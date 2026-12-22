# Persistence

Persistence building blocks for any .NET 10 application on ADO.NET and Dapper. SQL is written by hand, and the
library adds no ORM between it and the database.

- **Unit of work bound to a DI scope** (`NoesisVision.TechToolkit.Persistence.Transactions`). It works the same for a request, a message or a
  job. The connection opens on first use. Commit happens in one place; everything else rolls back. Rollbacks are
  announced.
- **Repositories with optimistic locking** (`NoesisVision.TechToolkit.Persistence.Dapper.TrackingRepository<TAggregate, TId, TRows>`). One base class
  serves a single-table anemic entity and a DDD aggregate with nested child tables. Only the rows record and the SQL
  differ. One `Save` inserts and updates.
- **Repositories of roots with state changes** (`NoesisVision.TechToolkit.Persistence.Dapper.StateChangeRepository<TAggregate, TId, TStateChange, TRows>`),
  a `TrackingRepository` that applies the root's state changes to the loaded rows, so the root need not show its state.
- **Change detection** (`NoesisVision.TechToolkit.Persistence.CollectionChanges`). It finds the child rows to insert, update and delete, in
  linear time.

Builds on `NoesisVision.TechToolkit`. The unit of work and the repositories use Dapper, the scope's cancellation
token (`NoesisVision.TechToolkit.Cancellation`) and the `Microsoft.Extensions` abstractions only: no web host and no database
provider, register any `DbDataSource`. `Transactions` also holds the web application's wiring: `AddTransactions`
builds an Npgsql data source from `ConnectionStrings:Database`, which it validates at startup, and calls `AddUnitOfWork`.
`TransactionalCommandHandler`, `TransactionalUseCase` and `TransactionalEventHandler` run what they wrap as a unit of
work. The SQL patterns below are PostgreSQL's (`unnest`, data-modifying CTEs). It sets
no Dapper conventions.

## Register

A web application calls `builder.AddTransactions(dataSourceName)`. Anything else registers the parts itself:

```csharp
services.AddSingleton<DbDataSource>(NpgsqlDataSource.Create(connectionString));
services.AddUnitOfWork(); // whoever opens a scope may bind its token: scope.ServiceProvider.GetRequiredService<ScopeCancellation>().CancelWhen(token)
services.AddOptions<UnitOfWorkOptions>().BindConfiguration("Transactions");             // optional
```

Run writes inside `UnitOfWork.Execute(work)`, e.g. from a decorator:

```csharp
services.AddCommandHandlers(modules)
    .DecorateCommandHandlersOutermostFirst(typeof(TransactionalCommandHandler<>), typeof(TransactionalCommandHandler<,>));
services.AddEventHandlers(modules).DecorateEventHandlersOutermostFirst(typeof(TransactionalEventHandler<>));
services.AddBehaviorsOf(typeof(OrderingService)).DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>));
```

Each handler of an event is a unit of work of its own, so one that fails does not undo the ones before it.

A nested call joins the running unit of work: an event handled in the scope of a running command commits or rolls
back with that command.

The aggregate of a `TrackingRepository` is a `RootEntity<TId>` (`NoesisVision.TechToolkit.Domain`). For a
`RootEntity<TId, TStateChange>`, use a [`StateChangeRepository`](#a-root-with-state-changes).

## Queries

A query reads through `DatabaseConnections`, with the methods of `NoesisVision.TechToolkit.Persistence.Dapper`:

```csharp
public static UseCase<FindOrder, OrderDetails?> FindOrder(DatabaseConnections connections) =>
    query => connections.QuerySingleOrDefault<OrderDetails>("select id, total from orders where id = @Id", new { query.Id });
```

- `Query`, `QuerySingleOrDefault`, `ExecuteScalar` and `QueryMultiple` each take a connection from the pool, pass the
  scope's token and return the connection. They start no transaction, also inside `TransactionalUseCase`.
- They do not see what the running unit of work has written. A command that needs its own changes reads through
  `TransactionProvider`.
- The `select`s of one `QueryMultiple` can see different data when another request saves in between. When they must
  match, run them in one transaction:
  `connections.InTransaction(transaction => ..., IsolationLevel.RepeatableRead)`.

## A single-table entity

```csharp
public sealed record CustomerRow(Guid Id, string Name, string? Email, int Version) : AggregateRows<Guid>;

public sealed class CustomerRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : TrackingRepository<Customer, Guid, CustomerRow>(transaction, cancellation)
{
    public Task<Customer?> Find(Guid id) => LoadById(id);

    protected override string RootTable => "customers";

    protected override string LoadSql => "select id, name, email, version from customers where id = @Id";

    protected override async Task<CustomerRow?> ReadRows(SqlMapper.GridReader results) =>
        await results.ReadSingleOrDefaultAsync<CustomerRow>();

    protected override Task Insert(CustomerRow row) =>
        Execute("insert into customers (id, name, email, version) values (@Id, @Name, @Email, @Version)", row);

    protected override async Task<bool> UpdateIfVersionMatches(CustomerRow tracked, CustomerRow current) =>
        await Execute("update customers set name = @Name, email = @Email, version = @Version " +
                      "where id = @Id and version = @Version - 1", current) == 1;

    protected override CustomerRow ToRows(Customer customer, int version) => new(customer.Id, customer.Name, customer.Email, version);

    protected override Customer ToAggregate(CustomerRow row) => new(row.Id) { Name = row.Name, Email = row.Email };
}
```

## An aggregate with child tables

The rows record has one member per table: `record DocumentRows(DocumentRow Document, IReadOnlyList<SectionRow>
Sections, IReadOnlyList<ParagraphRow> Paragraphs)`. Rows of a nested collection carry their parents' keys.

- **Load** with `LoadById(id)`. `LoadSql` is one `select` per table by `@Id`, root first, and `ReadRows` reads
  them. The base class appends a second `select version from {RootTable} where id = @Id`. An unchanged version
  proves that all statements read one state; otherwise the load repeats. This costs 0.01 ms per load. To load by
  another key, call `Load(sql, parameters, readRows)` and end the SQL with that `select version` yourself.
- **Strongly typed id.** `TId` may be the domain's id (`TrackingRepository<Order, OrderId, OrderRows>`); it must be
  `IEquatable<TId>`, which a `record struct` is. Dapper cannot bind it as `@Id`, so override
  `IdParameter(OrderId id) => id.Value`.
- **Save** in `UpdateIfVersionMatches`. Compute the changes per child table:
  `CollectionChanges.Between(tracked.Sections, current.Sections, section => section.Number)`. Pass them as one array
  per column: `new DynamicParameters(current.Document).WithChanges("Sections", changes)` gives
  `@AddedSectionsNumber`, `@ChangedSectionsHeading`, `@RemovedSectionsNumber` and so on.
- **Write the changes in one statement**, so that a refused version check writes nothing:

```sql
with root as (
    update documents set title = @Title, version = @Version
    where id = @Id and version = @Version - 1
    returning id
),
removed_sections as (
    delete from sections as stored using root
    where stored.document_id = root.id and stored.number = any(@RemovedSectionsNumber)
),
changed_sections as (
    update sections as stored set heading = section.heading
    from root, unnest(@ChangedSectionsNumber, @ChangedSectionsHeading) as section (number, heading)
    where stored.document_id = root.id and stored.number = section.number
),
added_sections as (
    insert into sections (document_id, number, heading)
    select root.id, section.number, section.heading
    from root, unnest(@AddedSectionsNumber, @AddedSectionsHeading) as section (number, heading)
)
select count(*)::int from root;
```

When no child row changed, run the root update alone. PostgreSQL plans the CTE statement again on every execution,
so for a root-only save the plain update is faster.

Full examples: `test/NoesisVision.TechToolkit.Persistence.Tests/Support` (`CustomerRepository.cs`,
`DocumentRepository.cs` and their rows).

## A root with state changes

`StateChangeRepository` is a `TrackingRepository`: it loads, compares and writes rows as above. Only the current rows
come from elsewhere: not from the state of the root, but from the tracked rows and the root's `NewStateChanges`. In
place of `ToRows`, write `Apply` and `WithVersion`:

```csharp
public sealed class SqlOrderRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : StateChangeRepository<Order, OrderId, Order.StateChanged, OrderRows>(transaction, cancellation)
{
    protected override OrderRows Apply(OrderRows? rows, Order.StateChanged stateChange) => stateChange switch
    {
        Order.Created created => new OrderRows(new OrderRow(created.Id.Value, PlacedOn: null, Version: 0), Items: []),
        _ when rows is null => throw new DesignError("A new order starts with Created."),
        Order.AmountIncreased increased => rows with
        {
            Items = rows.Items.ReplaceSingle(item => item.Sku == increased.Sku, item => item with { Amount = item.Amount + increased.By })
        },
        Order.Placed placed => rows with { Root = rows.Root with { PlacedOn = placed.PlacedOn } },
    };

    protected override OrderRows WithVersion(OrderRows rows, int version) =>
        rows with { Root = rows.Root with { Version = version } };

    // RootTable, LoadSql, ReadRows, ToAggregate, Insert and UpdateIfVersionMatches as in any repository
}
```

- The first change of a new root creates its rows. A root that this repository did not load and that does not start
  with that change is refused with `DesignError`, not inserted.
- **No new state changes, no write**, and the version stays.
- A column that the domain does not know keeps its value, because `Apply` copies the row.
- The state changes are not stored. To load, `ToAggregate` restores the root from rows.
- **Test that both `Apply` methods agree**, the root's and the repository's. Nothing else finds a change that one of
  them applies in another way. Copy `Rows_and_root_reach_the_same_state_after_every_change` from
  `test/NoesisVision.TechToolkit.Persistence.Tests/StateChangeRepositoryTests.cs`.
- After `ConcurrentChangeException`, run the whole use case again. Do not apply the changes to the new rows: the rules
  were checked against the old ones.
- Every `ReplaceSingle` copies the list of rows. That is cheap for a few changes, but 1000 changes to 1000 rows in one save
  take a few milliseconds.

Full example: `Support/BasketRepository.cs` and `Support/BasketRows.cs` in the same test project.

## Rules the base classes enforce

- `Save` updates an aggregate that this repository instance loaded or saved, and inserts any other one. An aggregate
  made in code with the id of a stored one is therefore inserted, and the insert fails on the primary key. To change
  a stored aggregate, load it.
- After `Remove`, `Save` of that instance is refused with `DesignError`.
- Two loads give two instances. When both are saved, the second save is refused with `DesignError`, not
  `ConcurrentChangeException`: the change in its way came from the same scope. Load once and pass the instance on.
- Every save that writes increments the version and applies only to the loaded version. Otherwise `ConcurrentChangeException` is
  thrown and nothing is written. `VersionOf(aggregate)` gives the loaded version, e.g. for an ETag: compare it with
  `If-Match` right after loading.
- When the transaction ends without a commit, the repository tracks no aggregate any more. An aggregate inserted by
  that transaction is new again, and its next `Save` inserts it. `Save` of any other one is refused with
  `DesignError`: load it again.
- `Remove` deletes with the same version check; override `DeleteIfVersionMatches` to support it.

## Rules the derived class must keep

- Outside a `StateChangeRepository`, `ToRows(ToAggregate(rows))` must equal `rows`: no trimming, rounding or padding on the way. Otherwise every save
  rewrites unchanged rows.
- The root update compares the version (`and version = @Version - 1`), and child statements run only when the root
  row was updated. The method name `UpdateIfVersionMatches` states the contract. Run the stale-save test from
  `test/NoesisVision.TechToolkit.Persistence.Tests` against your own repository.
- Writers outside the repository must increment `version` too.
