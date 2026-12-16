# NoesisVision.TechToolkit

Implementation patterns that a Noesis skill writes .NET code with: one
package, which needs the framework reference `Microsoft.AspNetCore.App`.

```bash
dotnet add package NoesisVision.TechToolkit
```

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

Registers every public static method of the service that returns a
`UseCase` on its own, scoped. Resolving one use case creates its own
dependencies and no others. One input type belongs to one use case, since
the container finds a use case by it: a second behavior that takes the same
input type throws `InvalidOperationException` and names it.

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

## Domain errors and value objects

- `DomainError` is a refusal of the domain: a business rule that the
  requested change would break. `Refusing<DomainError>` answers it with 422.
- `DesignError` is a mistake in the code, never answered to a client;
  `CorruptedDataError` is stored data that breaks a rule the domain never
  lets it break.
- `ValueObject<T>` is a value object over one value, such as an id:
  `public readonly record struct OrderId(Guid Value) : ValueObject<Guid>`.
- `"pallet".ToDomainModel<Packing>()` reads the member of an enum that a
  command or a query names, in any case.

## Messages

`NoesisVision.TechToolkit.Messages` holds the kinds of input: `Command` and
`Query`, the inputs of use cases, and `DomainEvent`, both a `Message`. A
`DomainEventHandler<TEvent>` handles the events of its type; as a
`MessageHandler` it takes any message, passes an event of its type on, and
throws `DesignError` for a message of another type.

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
