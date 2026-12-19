# NoesisVision.TechToolkit

Implementation patterns that a Noesis skill writes .NET code with: one
package, which needs the framework reference `Microsoft.AspNetCore.App`.

```bash
dotnet add package NoesisVision.TechToolkit
```

Two namespaces: `NoesisVision.TechToolkit.Application`, for use cases and
the messages they take, and `NoesisVision.TechToolkit.Domain`, for value
objects, root entities and state changes. The errors and `ToDomainModel` stay in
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
or loaded. A behavior keeps its changes with the protected `Record`, which
gives them back for the behavior to return. Two roots of the same type with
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
        PlacedOn = now;
        return Record(new Placed(now));
    }
}
```

A case holds only what its behavior changed. A behavior that changes
nothing, such as placing an order placed before, returns no changes. A
refusal is never a state change: the behavior throws `DomainError` and
changes nothing.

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
