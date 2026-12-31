# Persistence

Persistence building blocks for any .NET 10 application on ADO.NET and Dapper. SQL is written by hand, as text or in C#
that the compiler checks, and the library adds no ORM between it and the database.

- **Unit of work bound to a DI scope** (`NoesisVision.TechToolkit.Persistence.Transactions`). It works the same for a request, a message or a
  job. The connection opens on first use. Commit happens in one place; everything else rolls back. Rollbacks are
  announced.
- **Repositories with optimistic locking** (`NoesisVision.TechToolkit.Persistence.Dapper.TrackingRepository<TAggregate, TId, TRows>`). One base class
  serves a single-table anemic entity and a DDD aggregate with nested child tables. Only the rows record and the SQL
  differ. One `Save` inserts and updates.
- **Repositories of roots with state changes** (`NoesisVision.TechToolkit.Persistence.Dapper.StateChangeRepository<TAggregate, TId, TStateChange, TRows>`),
  a `TrackingRepository` that writes only when the root has new state changes.
- **SQL in C#** (`NoesisVision.TechToolkit.Persistence.PostgreSql`). PostgreSQL's `select`, `insert`, `update`, `delete`
  and `merge`, written as in SQL, with names, types and the order of clauses checked by the compiler. See
  [SQL in C#](#sql-in-c).
- **Change detection** (`NoesisVision.TechToolkit.Persistence.CollectionChanges`). It finds the child rows to insert, update and delete, in
  linear time. Two current rows with one key are a `DesignError`, not a conflict of the client.

Builds on `NoesisVision.TechToolkit`. The unit of work and the repositories use Dapper, the scope's cancellation
token (`NoesisVision.TechToolkit.Cancellation`) and the `Microsoft.Extensions` abstractions only: no web host and no database
provider, register any `DbDataSource`. `Transactions` also holds the web application's wiring: `AddTransactions`
builds an Npgsql data source from `ConnectionStrings:Database`, which it validates at startup, and calls `AddUnitOfWork`.
`TransactionalUseCase`, `TransactionalEventSubscriber` and `TransactionalCommandHandler` run what they wrap as a unit of
work. The SQL patterns below are PostgreSQL's (`unnest`). It sets
no Dapper conventions.

## Register

A web application calls `builder.AddTransactions(dataSourceName)`. Anything else registers the parts itself:

```csharp
services.AddSingleton<DbDataSource>(NpgsqlDataSource.Create(connectionString));
services.AddUnitOfWork(); // whoever opens a scope may bind its token: scope.ServiceProvider.GetRequiredService<ScopeCancellation>().CancelWhen(token)
services.AddOptions<UnitOfWorkOptions>().BindConfiguration("Transactions");             // optional
```

`AddTransactions` limits the pool to 30 connections, and the connection string changes that with `Maximum Pool Size`.
Keep instances × pool size below PostgreSQL's `max_connections`, which is 100 by default. A request that finds no free
connection in the pool waits for one, but a connection that PostgreSQL refuses (`53300`) fails the request.

Run writes inside `UnitOfWork.Execute(work)`, e.g. from a decorator:

```csharp
services.AddBehaviorsOf(typeof(OrderingService)).DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>));
services.AddEventSubscribers(modules).DecorateEventSubscribersOutermostFirst(typeof(TransactionalEventSubscriber<>));
```

Each handler of an event is a unit of work of its own, so one that fails does not undo the ones before it.

A nested call joins the running unit of work: an event handled in the scope of a running command commits or rolls
back with that command. When the nested one throws and the outer one catches the exception, nothing is committed and the
outer one ends with `DesignError`. Await every nested call, and run units of work of one scope one after another: a unit of
work that ends before a nested one is not committed, and the scope accepts no more writes.

PostgreSQL refuses every further command of a transaction after a failed one. Work that catches the `PostgresException`
and goes on therefore fails at the commit. To go on after a unique violation, write `on conflict do nothing`.

At the default isolation level, `ReadCommitted`, the transaction begins with the first write. A `TrackingRepository`
that loads before it takes a connection from the pool and returns it right after the load, so a use case that loads,
calls another system and then saves holds no connection during that call. The version check of the save finds a change
made in between. After the first write, a load runs in the transaction and sees what it wrote. At `RepeatableRead` and
`Serializable` the first load begins the transaction, because these levels promise one snapshot for all reads.

A load that locks rows with `for update` needs the transaction from the start: call `TransactionProvider.GetCurrent()`
before it, or the locks end with the load.

The aggregate of a `TrackingRepository` is an `Entity<TId>` (`NoesisVision.TechToolkit.Domain`). For a
`RootEntity<TId, TStateChange>`, use a [`StateChangeRepository`](#a-root-with-state-changes).

## Failed requests

`builder.AddPersistenceErrorHandling()` (`NoesisVision.TechToolkit.Persistence.Errors`) adds the answers to database
failures. Call it with `builder.AddErrorHandling(prefix)` of `NoesisVision.TechToolkit`.

| Failure                           | Status                | Kind                  |
| --------------------------------- | --------------------- | --------------------- |
| `ConcurrentChangeException`       | 409                   | `concurrent-change`   |
| Unique violation                  | 409                   | `conflict`            |
| Transient failure (`IsTransient`) | 503, `Retry-After: 5` | `service-unavailable` |
| `CommitOutcomeUnknownException`   | 503                   | `outcome-unknown`     |

A unit of work throws `CommitOutcomeUnknownException` when the connection breaks during the commit: the work may or may not
have been saved, so the answer has no `Retry-After` and tells the client to check before it repeats the request.

`RetryAdvice` knows these failures too: `ConcurrentChangeException` and a transient failure are `Later`,
`CommitOutcomeUnknownException` is `OnlyIfIdempotent`, and a unique violation, wrong SQL or a value out of range is
`Never`. Any other one is `Unknown`, such as a foreign key violation: the missing row may come later.

The client never sees PostgreSQL's message. The log names the violated constraint, as information. The 409 for a unique violation is a safety net: for a rule that the user can
fix, such as an e-mail address already taken, check it and throw an `OperationRefusedError`.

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

## SQL in C#

```csharp
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

public sealed class Orders() : Table<Orders>("orders")
{
    public Column<Guid> Id => Column<Guid>();
    public Column<Guid> ClientId => Column<Guid>();
    public Column<decimal> Total => Column<decimal>();
    public Column<DateTime> PlacedOn => Column<DateTime>(); // placed_on
}
```

```csharp
private static readonly Orders o = new Orders().As("o");

private static readonly Statement LatestOrders =
    Select(new { o.Id, o.PlacedOn, o.Total })
        .From(o)
        .Where(o.ClientId == Param<Guid>("ClientId") && o.Total > 100)
        .OrderBy(o.PlacedOn.Desc())
        .Limit(10);

public Task<IReadOnlyList<OrderRow>> LatestOf(Guid clientId) =>
    connections.Query<OrderRow>(LatestOrders, new { ClientId = clientId });
```

```sql
select o.id, o.placed_on as PlacedOn, o.total
from orders as o
where o.client_id = @ClientId and o.total > 100
order by o.placed_on desc
limit 10
```

A `Statement` converts to a `string`, so it goes wherever SQL goes: `DatabaseConnections`, `LoadSql`, `Execute` of a
repository, Dapper. It needs C# 14, the default of .NET 10.

### Tables from row types

`[Table]` on a row record makes the table class from it, so the columns are written once:

```csharp
[Table("sections")]
public sealed partial record SectionRow(Guid DocumentId, int Number, string Heading);
```

A source generator in the package adds these members to the record:

| Member                                    | What it is                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `SectionRow.Table`                        | The table, with a column for each parameter of the primary constructor                  |
| `Row` of the table                        | All its columns, for `select` and `insert`                                              |
| `Unnest("AddedSections", …)` of the table | The arrays of `WithColumns` and `WithChanges` as rows of `from`. For at most 16 columns |
| `SectionRow.Parameters`                   | The parameters that a passed row gives: `@DocumentId`, `@Number`, `@Heading`            |

```csharp
private static readonly SectionRow.Table Sections = new();

Select(Sections.Row).From(Sections).Where(Sections.DocumentId == Param<Guid>("Id")).OrderBy(Sections.Number)
InsertInto(Sections, Sections.Row).Values(SectionRow.Parameters)

var section = Sections.Unnest("Sections", "section");
InsertInto(Sections, Sections.Row).Select(Select(section.Columns).From(section))
```

- The column of `DocumentId` is `document_id`, and the column of an `int?` is a `Column<int>`.
- Renaming a property renames the column in the SQL.
- `SQL101` is the compiler error for a type that is not a partial record with a primary constructor, that is nested in a type
  that is not partial, that is local to its file, or that has a parameter with the name of a member of the table, such as
  `Columns` or `Row`.
- For a table in a schema, or a column with a name of its own, write the table class by hand.

### Build a statement once

The text is written when the statement is built, so keep the statement for the lifetime of the application:

- in a `static readonly` field, below the fields of its tables, because C# sets static fields from top to bottom, or
- in place, with `Cached(static () => Select(…)…)`. It builds on the first call. After that it finds the statement by the
  lambda and allocates nothing.

`Cached(sortOrder, static order => …)` keeps one statement for each of a few variants. A variant stays in memory, so it is
never what a user has typed. A lambda that uses a variable from around it, or a member of its object, is refused with
`DesignError`; with `static`, the compiler refuses it.

### Values

- **A value that changes is a parameter:** `Param<Guid>("Id")` is `@Id`. With `var row = Params<OrderRow>()`,
  `row.Of(r => r.PlacedOn)` takes the name and the type from the row. `ArrayParams<ItemRow>("AddedItems").Of(i => i.Sku)`
  is `@AddedItemsSku`, which `WithChanges("Items", changes)` fills.
- **A C# value is a constant of the SQL,** quoted: `o.Status == "placed"`. Where C# does not see that a constant is meant,
  write `Literal(1)`.
- `SQL102` is the compiler error for a constant that the code does not fix, such as `o.TaxId == command.TaxId`: a value in the
  text of a statement is logged with it, and PostgreSQL plans each text anew. Constants, `static readonly` fields, and what
  constructors, static methods and operators make of them, such as `TimeSpan.FromDays(7)`, are fixed. Write `Param` for any
  other value, or `Literal(value)` when it may stand in the text. `Limit` and `Offset` take any number.
- `T` of a `Column<T>` is never nullable, also when the column is. Ask with `IsNull()`, and set `Null`.
  Nothing is equal to `Null`, greater or less, so `o.Status == Null`, `NotIn("paid", Null)` and `Case(o.Status).When(Null)` are
  refused with `DesignError`.
- `DateTime.MaxValue` and `DateOnly.MaxValue` are `infinity`, and their `MinValue` is `-infinity`, in a constant as in a parameter.
- `SQL103` is the compiler error for a condition of the SQL that C# would have to decide, such as `o.Total > 100 ? a : b` or
  `if (o.Id == 1)`: C# does not know the rows. Write `Case().When(o.Total > 100).Then(a).Else(b).End()`.

### NodaTime

`MapNodaTime()` (`NoesisVision.TechToolkit.Persistence.Dapper`) lets Npgsql and Dapper read and write the types of NodaTime,
in rows, parameters and arrays:

```csharp
builder.AddTransactions("SalesDB", dataSource => dataSource.MapNodaTime());
```

| NodaTime             | PostgreSQL    |
| -------------------- | ------------- |
| `Instant`            | `timestamptz` |
| `LocalDateTime`      | `timestamp`   |
| `LocalDate`          | `date`        |
| `LocalTime`          | `time`        |
| `Period`, `Duration` | `interval`    |

Columns, constants, operators and functions take them like the types of .NET, and an `Instant` does not compare with a
`LocalDateTime`. A function that takes no time returns a type of .NET. Convert it, which changes the type and not the SQL:

```csharp
Select(o.Id).From(o).Where(o.PlacedOn > Now().ToInstant() - Interval("1 month") && o.DueOn <= CurrentDate.ToLocalDate())
```

- **Rows then hold types of NodaTime only.** Npgsql returns an `Instant` for each `timestamptz`, so Dapper no longer reads a
  row with a `DateTime`. A `DateTime` parameter still works.
- PostgreSQL keeps microseconds, and the clock of .NET gives tenths of them. Take the time from `SystemClock`
  (`NoesisVision.TechToolkit.Time`), which cuts it to microseconds. Otherwise an `Instant` comes back from the database
  as another one than was saved.
- An `interval` with months is a `Period`. Reading it as a `Duration` throws.
- Npgsql normalizes each `Period` that it reads: a stored `24 hours` comes back as 1 day. For an exact length of time, use
  a `Duration`.

### SQL and C#

| SQL                                             | C#                                                             |
| ----------------------------------------------- | -------------------------------------------------------------- |
| `a = b and not (c or d)`                        | `a == b && !(c \|\| d)`                                        |
| `a is null`, `a is distinct from b`             | `a.IsNull()`, `a.IsDistinctFrom(b)`                            |
| `a in (1, 2)`, `a in (select …)`                | `a.In(1, 2)`, `a.In(Select(…)…)`                               |
| `a = any(@Ids)`                                 | `a == Any(Param<Guid[]>("Ids"))`                               |
| `(a, b) > (@A, @B)`                             | `Row(a, b) > Row(Param<int>("A"), Param<int>("B"))`            |
| `a::int`, `a::numeric(10, 2)`                   | `a.Cast<int>()`, `a.Cast<decimal>("numeric(10, 2)")`           |
| `a \|\| b`                                      | `a.Concat(b)`                                                  |
| `case when a then 1 else 2 end`                 | `Case().When(a).Then(1).Else(2).End()`                         |
| `count(distinct a) filter (where b)`            | `Count(Distinct, a).FilterWhere(b)`                            |
| `row_number() over (partition by a order by b)` | `RowNumber().Over(PartitionBy(a).OrderBy(b))`                  |
| `data -> 'a' ->> 'b'`, `data @> '{}'`           | `data.Get("a").GetText("b")`, `data.Contains(new Jsonb("{}"))` |
| `now() - interval '1 month'`                    | `Now() - Interval("1 month")`                                  |
| `select distinct on (a) a, b`                   | `Select(DistinctOn(a), a, b)`                                  |
| `left join lateral (…) as t on true`            | `.LeftJoin(Lateral(t)).On(true)`                               |
| `for update of o, i skip locked`                | `.ForUpdate().Of(o).Of(i).SkipLocked()`                        |
| `insert into t (a, b) values (1, default)`      | `InsertInto(t, t.A, t.B).Values(1, Default)`                   |
| `on conflict (a) do update set b = excluded.b`  | `.OnConflict(t.A).DoUpdate().Set(t.B, Excluded(t.B))`          |
| `update t set a = 1, b = 2 from s where …`      | `Update(t).Set(t.A, 1).Set(t.B, 2).From(s).Where(…)`           |
| `delete from t using s where … returning a`     | `DeleteFrom(t).Using(s).Where(…).Returning(t.A)`               |
| `when matched then update set a = 1`            | `.WhenMatched().ThenUpdate().Set(t.A, 1)`                      |

For the rest, write the SQL by hand in one place: `Raw<int>($"width_bucket({o.Total}, 0, 100, 5)")`, and
`RawRows<(int, string)>($"my_function({o.Id})")` in `from`. A hole takes only what the DSL has written, so a value of the
application cannot become SQL.

The DSL has no DDL: tables are created by migrations.

### Queries in `from` and in `with`

A query that names its columns with an anonymous type can be read by another one. Its columns are in `Columns`:

```csharp
var totals = Select(new { i.OrderId, Total = Sum(i.Price * i.Quantity) }).From(i).GroupBy(i.OrderId).As("totals");

Select(o.Id, totals.Columns.Total).From(o).Join(totals).On(totals.Columns.OrderId == o.Id)
```

`Cte("totals", query)` is the same for `with`, and takes a change with `Returning(new { … })` too:

```csharp
var removed = Cte("removed", DeleteFrom(o).Where(o.PlacedOn < Param<DateTime>("Before")).Returning(new { o.Id }));

With([removed], Select(Count()).From(removed))
```

All parts of a `union` in the statement can read them.

`OrderBy(row => row.Total)` sorts by a column of the result. PostgreSQL does not read such a column inside an expression, so
`OrderBy(row => Lower(row.Name))` is refused with `DesignError`.

The save of child rows, with the table that `[Table]` makes:

```csharp
private static readonly Statement SaveSections = Batch(
    DeleteFrom(Sections)
        .Where(Sections.DocumentId == Param<Guid>("Id") && Sections.Number == Any(ArrayParams<SectionRow>("RemovedSections").Of(s => s.Number))),
    Update(Sections).Set(Sections.Heading, Changed.Columns.Heading).From(Changed)
        .Where(Sections.DocumentId == Param<Guid>("Id") && Sections.Number == Changed.Columns.Number),
    InsertInto(Sections, Sections.Row).Select(Select(Added.Columns).From(Added)));

private static DerivedTable<SectionRow.Columns> Changed => Sections.Unnest("ChangedSections", "changed");
private static DerivedTable<SectionRow.Columns> Added => Sections.Unnest("AddedSections", "added");
```

A recursive query reads its own rows: `Cte("tree", first).UnionAll(tree => next)`, passed to `WithRecursive`.

### What the compiler does not check

- That a column belongs to a table in `from`, and that a query with `group by` selects only what it groups.
- That the database has the declared tables and columns, and that the passed object has every parameter.
- More than 16 columns listed one by one: `InsertInto` then checks the number and the types of the values when the statement is built.

A statement with such a mistake fails on its first run, so run each one once in a test.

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
- **Load with a single statement**, such as `update ... returning` or a `select` of many single-table aggregates, by
  passing the rows of each aggregate to `ToTrackedAggregate(rows)`. One statement reads one state, so it needs no
  second `select version`.
- **Strongly typed id.** `TId` may be the domain's id (`TrackingRepository<Order, OrderId, OrderRows>`); it must be
  `IEquatable<TId>`, which a `record struct` is. Dapper cannot bind it as `@Id`, so override
  `IdParameter(OrderId id) => id.Value`.
- **Save** in `UpdateIfVersionMatches`: update the root, and write the child rows only when it was updated.

```csharp
protected override async Task<bool> UpdateIfVersionMatches(DocumentRows tracked, DocumentRows current)
{
    if (await Execute(UpdateDocument, current.Document) != 1)
        return false;

    var changes = CollectionChanges.Between(tracked.Sections, current.Sections, section => section.Number);
    if (!changes.IsEmpty)
        await Execute(SaveSections, new DynamicParameters(new { current.Document.Id }).WithChanges("Sections", changes));

    return true;
}
```

`UpdateDocument` checks the version:

```sql
update documents set title = @Title, version = @Version where id = @Id and version = @Version - 1
```

`WithChanges` passes one array per column, `@AddedSectionsNumber`, `@ChangedSectionsHeading` and so on. A column is a property
with a setter, so a row can have computed properties too. `SaveSections` is sent in one
call, and its statements run in this order:

```sql
delete from sections where document_id = @Id and number = any(@RemovedSectionsNumber);

update sections as stored set heading = section.heading
from unnest(@ChangedSectionsNumber, @ChangedSectionsHeading) as section (number, heading)
where stored.document_id = @Id and stored.number = section.number;

insert into sections (document_id, number, heading)
select @Id, section.number, section.heading
from unnest(@AddedSectionsNumber, @AddedSectionsHeading) as section (number, heading);
```

- **Remove, change, add.** An added row can then take a unique value of a removed one. With nested child tables, remove children before
  their parents and add them after.
- The updated root stays locked until the end of the transaction, so no other save of the aggregate comes in between.
- Do not put the changes into one `with`: PostgreSQL runs them in any order.

Create the id of a root with `Guid.CreateVersion7()`. Its values grow with time, so new rows go to the end of the
indexes that start with it, also in child tables. Values of `Guid.NewGuid()` are random and touch pages all over them.
A version 7 id shows its time of creation to whoever sees it.

Full examples: `test/NoesisVision.TechToolkit.Persistence.Tests/Support` (`CustomerRepository.cs`,
`DocumentRepository.cs` and their rows).

## A root with state changes

`StateChangeRepository` is a `TrackingRepository`: it loads, compares and writes rows as above. The root's
`NewStateChanges` only tell whether there is anything to save.

The root keeps its state private. Nest the rows in it, in a file of their own, `Order.Rows.cs`: a nested type sees the
private state, and nobody else does. With its own `[Layer]` it is an adapter, although the root is domain.

```csharp
public sealed partial class Order
{
    [Layer("Adapters")]
    [Dto]
    public sealed record Rows(OrderRow Root, IReadOnlyList<OrderItemRow> Items) : AggregateRows<OrderId>
    {
        public OrderId Id => new(Root.Id);
        public int Version => Root.Version;

        public static Rows From(Order order, int version) => new(
            new OrderRow(order.Id.Value, order._placedOn, version),
            [.. order._items.Select(item => new OrderItemRow(item.Key, item.Value))]);

        public Order ToOrder()
        {
            var order = new Order(Id) { _placedOn = Root.PlacedOn };
            foreach (var item in Items)
                order._items.Add(item.Sku, item.Amount);

            return order;
        }
    }
}

public sealed class SqlOrderRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : StateChangeRepository<Order, OrderId, Order.StateChanged, Order.Rows>(transaction, cancellation)
{
    protected override Order.Rows ToRows(Order order, int version) => Order.Rows.From(order, version);

    protected override Order ToAggregate(Order.Rows rows) => rows.ToOrder();

    // RootTable, LoadSql, ReadRows, Insert and UpdateIfVersionMatches as in any repository
}
```

- **The root does not use its rows.** The compiler does not check it.
- When the domain and the adapters are separate projects, a class cannot be `partial` across them. The root must then
  show what is stored.
- **Test that the rows hold the whole state.** Nothing else finds a field that they forget. Copy
  `A_root_is_restored_from_its_rows_as_it_was_after_every_change` from
  `test/NoesisVision.TechToolkit.Persistence.Tests/StateChangeRepositoryTests.cs`.
- **No new state changes, no write**, and the version stays. A root that this repository did not load and that has no
  new state changes is refused with `DesignError`.
- The state changes are not stored.
- After `ConcurrentChangeException`, run the whole use case again. Do not apply the changes to the new rows: the rules
  were checked against the old ones.

Full example: `Support/BasketRepository.cs` and `Support/Basket.Rows.cs` in the same test project.

## Rules the base classes enforce

- `Save` updates an aggregate that this repository instance loaded or saved, and inserts any other one. An aggregate
  made in code with the id of a stored one is therefore inserted, and the insert fails on the primary key. To change
  a stored aggregate, load it.
- After `Remove`, `Save` of that instance is refused with `DesignError`.
- Rows that break a rule of the domain while `ToAggregate` runs throw `CorruptedDataError` with the id of the aggregate,
  whatever class of error the rule throws. So wrong stored data is a 500, and never a mistake of the client.
- Two loads give two instances. When both are saved, the second save is refused with `DesignError`, not
  `ConcurrentChangeException`: the change in its way came from the same scope. Load once and pass the instance on.
- Every save that writes increments the version and applies only to the loaded version. Otherwise `ConcurrentChangeException` is
  thrown and nothing is written. `VersionOf(aggregate)` gives the loaded version, e.g. for an ETag: compare it with
  `If-Match` right after loading.
- When the unit of work ends without a commit, also before its first write, the repository tracks no aggregate any
  more. An aggregate inserted by its transaction is new again, and its next `Save` inserts it. `Save` of any other one is refused with
  `DesignError`: load it again.
- `Remove` deletes with the same version check; override `DeleteIfVersionMatches` to support it.

## Rules the derived class must keep

- `ToRows(ToAggregate(rows))` must equal `rows`: no trimming, rounding or padding on the way. Otherwise every save
  rewrites unchanged rows. Save, load and compare an aggregate after every kind of change in a test.
- Leave a column that the domain does not know out of the rows and out of the `update`. It then keeps its value. In the
  rows it would be overwritten, because `ToRows` cannot fill it.
- The root update compares the version (`and version = @Version - 1`), and child statements run only when the root
  row was updated. The method name `UpdateIfVersionMatches` states the contract. Run the stale-save test from
  `test/NoesisVision.TechToolkit.Persistence.Tests` against your own repository.
- Writers outside the repository must increment `version` too.
