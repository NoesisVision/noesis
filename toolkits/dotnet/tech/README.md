# NoesisVision.TechToolkit

Implementation patterns that a Noesis skill writes .NET code with: one
package, which needs the framework reference `Microsoft.AspNetCore.App`.

Until the first release a project references it by path:
`toolkits/dotnet/tech/src/NoesisVision.TechToolkit/NoesisVision.TechToolkit.csproj`.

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

## Build and test

```bash
dotnet test toolkits/dotnet/tech/NoesisVision.TechToolkit.slnx
```
