---
name: write-dotnet-specs
description: Write BDD specs for a C# / .NET project with the Noesis BDD toolkit — rules, manual processes, actors and scenarios that are xUnit tests and business requirements at once, and the declarations of the behaviors they name — so that the tests run and a Noesis scan reads the rules, scenarios, processes and actors into the system model. Use when the user asks to write, add or fix a spec, a scenario, a rule, a business rule test or an acceptance test in a .NET project that references NoesisVision.BddToolkit, or to declare a behavior for a spec.
argument-hint: [what-to-specify]
---

# Write BDD specs in .NET

A spec is an xUnit test class of a specs project. Its static fields declare
rules, manual processes and actors with `Bdd.*`, and each test method returns
one scenario. The test runs the scenario; the Noesis C# parser reads the same
code statically and the scan turns it into rules, scenarios, manual
processes and actors of the system model. So the shape of a spec is fixed:
write it as below, or the scan cannot read it.

Until their first release the toolkits are referenced by path from a
checkout of `https://github.com/NoesisVision/noesis`:

- the specs project references the BDD toolkit,
  `toolkits/dotnet/bdd/src/NoesisVision.BddToolkit`;
- the application project references the tech toolkit,
  `toolkits/dotnet/tech/src/NoesisVision.TechToolkit`, for `UseCase` and
  `AddBehaviorsOf`;
- the domain and application projects take `[ApplicationService]`,
  `[Behavior]` and the other annotations from the `NoesisVision.Annotations`
  package on nuget.org.

## What a spec declares

```csharp
public sealed class OrderPlacing
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    private readonly Driver _driver = new ContainerDriver(services);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(_driver)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused");
}
```

- A rule, a manual process and an actor are `static readonly` fields
  initialized by `Bdd.Rule(kind).For(behavior)`, `Bdd.ManualProcess()` and
  `Bdd.Actor()`. Actors that several processes share live in one static
  class, so an actor is one actor everywhere.
- A scenario is a test method whose body returns `Bdd.Scenario()…`: never
  keep the chain in a local or leave it as a statement.
- Names come from identifiers as sentences: `PricesOfPlacedOrderAreFinal`
  is "Prices of placed order are final". Give a name only when the
  identifier cannot say it, as a string literal: `Bdd.Actor("B2B client")`.
  A name has no `.` and no `|`.
- `RuleKind` is one of `Validation`, `StateChange`, `Post`, `Computation`,
  `Coordination`, `Configuration`.
- A step text is a string literal, or an interpolated string whose holes are
  parameters of the test method, constants or static members. A `[Theory]`
  with `[InlineData]` rows is a scenario with an examples table.

## Scenarios

| Family                | Started by                            | Steps                                 |
| --------------------- | ------------------------------------- | ------------------------------------- |
| Rule on a subject     | `.Rule(rule).On(subject)`             | Behaviors, and lambdas on the subject |
| Rule through a driver | `.Rule(rule).Via(driver)`             | Behaviors only                        |
| Manual process        | `.ManualProcess(process).Via(driver)` | An actor and a behavior in every step |

A scenario is `Given`s, then rounds of `When` and `Then`; `And` continues
the stage it stands in. In a rule scenario `When` runs the rule's behavior
and takes its input only. `ThenThrows<T>` follows a `When` without `out`.
An output leaves a step through `out var` and is a plain value afterwards.
In a manual process every step, `Given` and `Then` included, is an actor
running a behavior, or a condition on an earlier output, so the scenario
runs at any level its driver gives.

## Drivers

A driver decides what "run this behavior" means at one level, so one
scenario runs at several. `.On(subject)` runs the rule's behavior on an
instance the test made, through `DirectDriver.Of(subjects)` of the toolkit.
`.Via(driver)` takes any `Driver`: one that resolves the subject, the
block or the use case `Behavior.Subject` names, from the application's DI
container, or one that sends each behavior to its HTTP endpoint. Until the
toolkit ships them, a specs project holds such drivers itself; the example
`examples/ecommerce-dotnet/Sales/Sales.Specs/Support/` has
`ContainerDriver` and `ApiDriver`. Make one test class for each level a
scenario runs at, deriving from an abstract class that holds the scenarios
and takes the driver.

## Declaring the behaviors specs name

A spec names a behavior by a field of a declarations class. Before a spec
names a behavior, find its field in the specs project. If there is none, add
it:

1. **The class.** One static class for each building block whose behaviors
   specs name, named after the block with the postfix `Behaviors`:
   `OrderBehaviors`, `WholesaleOrderingServiceBehaviors`. An application
   service is one block, so its use cases are one class.
2. **The namespace and folder** mirror the block's: replace the root
   namespace of the block's project by the root namespace of the specs
   project. `MyCompany.ECommerce.Sales.Orders.Order` gives
   `MyCompany.ECommerce.Sales.Specs.Orders.OrderBehaviors`, in
   `Sales.Specs/Orders/`. Create the class there if it is missing.
3. **The field.** `public static readonly`, named as the method, in the
   order of the methods of the block.
   - A use case of an application service (a public static method of an
     `[ApplicationService]` class that returns `UseCase<TInput, TOutput>`)
     is declared by its method group:

     ```csharp
     public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceWholesaleOrder =
         Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder);
     ```

   - A behavior of any other block is a lambda with typed parameters that
     makes one call on its first parameter, the block:

     ```csharp
     public static readonly Behavior<(Offer, PriceChangesPolicy), Nothing> ConfirmPrices =
         Bdd.Behavior((Order order, Offer offer, PriceChangesPolicy policy) => order.ConfirmPrices(offer, policy));
     ```

4. **The field's type** comes from the method: the type arguments of the
   returned `UseCase`, or the parameters and the return type of the block's
   method, several inputs as a tuple, none or no output as `Nothing`.
   `Task<T>` is `T`.

Each overload a spec names is a field of its own and a behavior of its own.
A behavior that no spec names is not declared. Two fields of one method are
one behavior; do not add a second.

After a change of a method's signature, build the specs project: a field
that no longer fits fails the build or its first run. Fix the field, not the
spec around it.

## Analyzers

The toolkit's analyzers make a spec the scan cannot read, or that fails as
soon as it runs, a compile error, `BDD101` to `BDD107`. Fix the spec as the
message says; never suppress one.

## Checking

1. Build and run the specs project (`dotnet run` in an xUnit v3 project, or
   `dotnet test`). Every scenario passes.
2. Scan with `scan_system_model` and read the result with
   `get_newest_system_model`: each rule, scenario, manual process and actor
   is there, and a diagnostic names any declaration the scan dropped and
   why.
