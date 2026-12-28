# NoesisVision.TechToolkit

Implementation patterns that a Noesis skill writes .NET code with: one
package, which needs the framework reference `Microsoft.AspNetCore.App`.

```bash
dotnet add package NoesisVision.TechToolkit
```

Four namespaces: `NoesisVision.TechToolkit.Application`, for use cases,
command handlers and the messages they take, `NoesisVision.TechToolkit.Domain`,
for value objects, root entities and state changes,
`NoesisVision.TechToolkit.Cancellation`, for the scope's cancellation token, and
`NoesisVision.TechToolkit.Configuration`, for validated options. The errors and `ToDomainModel` stay in
`NoesisVision.TechToolkit`.

## A behavior of an application service is a use case

```csharp
[ApplicationService]
public static class WholesaleOrderingService
{
    public static UseCase<PlaceOrder, OrderPlaced> PlaceWholesaleOrder(Order.Repository orders, Clock clock) =>
        async command => { /* ... */ };
}
```

`UseCase<TInput, TOutput>` is a delegate: the use case, with a command or a
query as its input. The public static method that returns it is the
behavior; its parameters are the behavior's dependencies, not its inputs.
The Noesis scanner reads the use case's input and output as the behavior's,
and the BDD toolkit declares the behavior with
`Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)`.

## Registration

```csharp
builder.Services.AddBehaviorsOf(typeof(WholesaleOrderingService));
```

`DI.AddBehaviorsOf` registers every public static method of the service
that returns a `UseCase` on its own, scoped. Resolving one use case creates
its own dependencies and no others. One input type belongs to one use case,
since the container finds a use case by it: a second behavior that takes the
same input type throws `InvalidOperationException` and names it.

## Endpoints

```csharp
var orders = app.MapGroup("/wholesale/orders").AddEndpointFilter(UseCaseEndpoints.Refusing<DomainError>);
orders.MapPost<PlaceOrder, OrderPlaced>("/placements");
```

- `MapPost<TInput, TOutput>(pattern)` maps a POST endpoint to the use case
  that takes its body. The endpoint asks the container for that use case
  only.
- `UseCaseEndpoints.Refusing<TRefusal>` answers a refusal of the domain, an
  exception of `TRefusal`, with 422 and problem details: `code` is the name
  of the exception's type, and `detail` its message, which reaches the
  client, so a refusal's message must be fit to show. A refusal without a
  message of its own has no `detail`.

## Messages

`Command` and `Query` are the inputs of use cases, and `Event` something
that happened, which other parts of the system react to; a command and an
event are each a `Message`. An `EventHandler<TEvent>` handles the events of
its type; as a `MessageHandler` it takes any message, passes an event of its
type on, and throws `DesignError` for a message of another type.

`System.EventHandler<TEventArgs>` has the same name, so a file with implicit
usings names the handler with its namespace:

```csharp
public class OrderPlacedHandler : NoesisVision.TechToolkit.Application.EventHandler<OrderPlaced>
```

## Errors and value objects

- `DomainError` is a refusal of the domain: a business rule that the
  requested change would break. `Refusing<DomainError>` answers it with 422.
  Its message, when given, reaches the client:
  `throw new DomainError("The order has no box of paper to confirm the price of.")`.
- `DesignError` is a mistake in the code, never answered to a client.
- `ValueObject<T>`, in `NoesisVision.TechToolkit.Domain`, is a value object
  over one value, such as an id:
  `public readonly record struct OrderId(Guid Value) : ValueObject<Guid>`.
- `"pallet".ToDomainModel<Packing>()` reads the member of an enum that a
  command or a query names, in any case.

## Root entities and state changes

`RootEntity<TId, TStateChange>`, in `NoesisVision.TechToolkit.Domain`, is the
base class of an aggregate or a root entity: it has its `Id` and keeps in
`NewStateChanges` the state changes its behaviors made since it was created
or loaded. A behavior ends with the protected `Record`, which applies the
changes, keeps them and gives them back for the behavior to return. Two roots of the same type with
the same id are equal.

`StateChange` is a change of the state of a root. The root declares all its
changes as one union that implements it. Each behavior returns the changes it
made, one case for each effect it has on the state:

```csharp
public partial class Order(OrderId id) : RootEntity<OrderId, Order.StateChanged>(id)
{
    public readonly union StateChanged(Created, ProductAdded, PriceAgreementSet, Placed) : StateChange;

    public readonly record struct Placed(DateTime PlacedOn);

    public IReadOnlyList<StateChanged> Place(DateTime now)
    {
        if (IsPlaced) return [];
        return Record(new Placed(now));
    }

    protected override void Apply(StateChanged stateChange)
    {
        switch (stateChange)
        {
            case Placed placed: PlacedOn = placed.PlacedOn; break;
            // one case for each state change
            default: throw new DesignError($"{stateChange} is not applied to an order.");
        }
    }
}
```

`Apply` is the only place that changes the state. It only sets what the
change describes: the behavior checks the rules, and chooses new ids and
times, before it records. So the same changes always give the same state, and
the protected `Replay` restores a root from them, for example in a test:

```csharp
public static Order RestoreFrom(OrderId id, IEnumerable<StateChanged> stateChanges)
{
    var order = new Order(id);
    order.Replay(stateChanges);
    return order;
}
```

The compiler does not check that a `switch` statement covers every case of a
union, hence the `default`.

This is not event sourcing: the changes need not be stored.
`StateChangeRepository`, in `NoesisVision.TechToolkit.Persistence`, applies
them to the rows that it loaded and saves the rows.

A case holds only what its behavior changed. A behavior that changes
nothing, such as placing an order placed before, returns no changes. A
refusal is never a state change: the behavior throws `DomainError` and
changes nothing.

`RootEntity<TId, TStateChange>` is a `RootEntity<TId>`: the id and the
equality by id, without state changes. Code that needs only the id, such as
a repository, takes `RootEntity<TId>`, and a root without state changes
derives from it directly.

## Decorators of use cases

```csharp
builder.Services
    .AddBehaviorsOf(typeof(WholesaleOrderingService))
    .DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>));
```

`DecorateUseCasesOutermostFirst` wraps every registered use case in the
given decorators, the first one outermost. A decorator is an open generic
class of `TInput` and `TOutput` that implements
`UseCaseDecorator<TInput, TOutput>` and takes the use case it wraps in its
constructor. Call it after `AddBehaviorsOf` of every application service.

## Command handlers

```csharp
builder.Services
    .AddCommandHandlers(typeof(Program).Assembly)
    .DecorateCommandHandlersOutermostFirst(typeof(Logged<>), typeof(Logged<,>));
```

`AddCommandHandlers` registers every class of the assemblies that implements
`CommandHandler<TCommand>` or `CommandHandler<TCommand, TResult>`, scoped; two
handlers of one command throw `InvalidOperationException`. A decorator is an
open generic class that implements one of the two interfaces, so a concern
lists one class for each. `await app.VerifyCommandHandlers(assemblies)`
resolves the handler of every command at startup and names those without one.

## Query handlers

`AddQueryHandlers(assemblies)` registers every class of the assemblies that
implements `QueryHandler<TQuery, TResult>`, scoped; two handlers of one query
throw `InvalidOperationException`. `DecorateQueryHandlersOutermostFirst(typeof(Logged<,>))`
wraps them, as for command handlers.

## Event handlers

```csharp
builder.Services
    .AddEventHandlers(typeof(Program).Assembly)
    .DecorateEventHandlersOutermostFirst(typeof(TransactionalEventHandler<>));
```

`AddEventHandlers` registers every class of the assemblies that implements
`EventHandler<TEvent>`, scoped. An event may have several handlers, or none:
`GetServices<EventHandler<OrderPlaced>>()` gives them all, each one decorated on
its own. The toolkit does not publish events; the application calls the handlers.

## Cancellation

`CancellationProvider` gives the cancellation token of the current DI scope, so
that no code passes a token on. `builder.AddRequestCancellation()` registers it
and `app.UseRequestCancellation()` cancels it when the client disconnects. It is
also cancelled when the host stops, after `Cancellation:ShutdownGracePeriod`.
Outside a web application, call `services.AddScopeCancellation()` and bind a
token with `ScopeCancellation.CancelWhen(token)`.

## Configuration

`builder.AddConfiguration()` adds secret files, one per key, from `/run/secrets`
or the directory that `SecretsDirectory` names; environment variables and the
command line override them. The file name is the key: `ConnectionStrings__Database`
is `ConnectionStrings:Database`. A `SecretsDirectory` that does not exist stops
the startup; a missing `/run/secrets` does not.

`services.AddValidatedOptions<TOptions>(section)` binds options that stop the
startup when invalid, and
`await app.ValidateConfiguration()` reports all their failures at once.

- Secrets are read once, at startup. After you change one, restart the
  application.
- Bind a secret to a `string`. When a value cannot be converted to another type,
  .NET puts the value into the error message, and so into the logs.

## Persistence

`NoesisVision.TechToolkit.Persistence`, a package of its own, so that the
use cases alone need no Dapper or Npgsql: a unit of work bound to a
DI scope, Dapper repositories of root entities with optimistic locking on
PostgreSQL, SQL written in C# that the compiler checks, and the decorators `TransactionalUseCase`,
`TransactionalCommandHandler` and `TransactionalEventHandler`. See
`src/NoesisVision.TechToolkit.Persistence/README.md`. Its tests
run PostgreSQL in a container and need Docker.

## In the Noesis repository

```bash
dotnet test toolkits/dotnet/tech/NoesisVision.TechToolkit.slnx
```

Noesis develops both toolkits: `bun run dev:toolkits-dotnet`, from the
repository's root, runs it on `toolkits/dotnet`, whose `.noesis/settings.json`
scans `NoesisVision.Toolkits.slnx`, both toolkits with their tests. It leaves
out the namespaces `*.Tests.*`, whose sample domains are no part of the
toolkits. Every class, struct, interface and enum of the toolkits carries an
attribute of `NoesisVision.Annotations`, so that the scan finds it: a new type
takes one too.
