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

The packages are on nuget.org:

- the specs project references `NoesisVision.BddToolkit`, which brings the
  analyzers;
- the application project references `NoesisVision.TechToolkit`, for
  `UseCase` and `AddBehaviorsOf`;
- the domain and application projects take `[ApplicationService]`,
  `[Behavior]` and the other annotations from `NoesisVision.Annotations`.

## What a spec declares

```csharp
public sealed class OrderPlacing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<PricesNotConfirmed>("placing the order is refused");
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
On a subject, a `Then` lambda that returns a `bool`, also in a `Task`, is a
condition and has to be true; any other lambda only has to succeed.
In a manual process every step, `Given` and `Then` included, is an actor
running a behavior, or a condition on an earlier output, so the scenario
runs at any level its driver gives.

## Drivers

A driver decides what "run this behavior" means at one level, so one
scenario runs at several. The toolkit has three:

- `DirectDriver.Of(subjects)`, behind `.On(subject)`: the behavior runs on
  an instance the test made.
- `ContainerDriver(services)`: the subject `Behavior.Subject` names, the use
  case of an application service or a block, comes from the application's DI
  container, in a scope of its own for each step.
- `ApiDriver(http, json)`: each behavior is an HTTP request to the running
  application, its output read with the JSON options the application writes
  with. Declare it once, beside the endpoints and before the first step:
  - `Map(behavior, input => request)` for each behavior, or
    `Map(behavior, (input, step) => request)` to use the step.
  - `Refusal(code, () => exception)` for each refusal a spec expects.
    The code is the `code` of the problem details: the name of the refusal's
    own type, so a subclass needs a mapping of its own. The message of a
    refusal stays in the log, so check the type of the exception, not its
    message.
  - `As(actor, request => ...)` for the credentials of each actor, or
    `As(actor, async (request, token) => ...)` for a token that takes a
    call to get.
  - Give it a client that keeps no cookies and follows no redirects
    (`WebApplicationFactory.ClientOptions`), so no actor's credentials reach
    another's step.

A failure of the level fails the scenario at once, a `ThenThrows` included:
`BehaviorNotAtLevel` for a behavior without an endpoint or a service that
the container lacks or cannot create, `ApiRequestFailed` for an error of the
application, a route that does not exist, or a refusal whose code the
driver does not map. Add what the level lacks; never skip the step.

For a scenario that runs at several levels:

- Put the scenarios in an abstract class that takes a `Driver`, and derive
  one sealed class for each level. Each gets the driver from an
  `IClassFixture` that starts the application once for its class: a class
  derived from `WebApplicationFactory<Program>` and `IAsyncLifetime`, with
  the fakes of the infrastructure, logging off
  (`ConfigureLogging(logging => logging.ClearProviders())`), configuration
  files read once (`UseSetting("hostBuilder:reloadConfigOnChange",
  "false")`), and the level fixed. No spec creates a
  `WebApplicationFactory` itself; a spec that needs other fakes makes its
  application with `WithWebHostBuilder` on the shared one, which disposes it.
- Pass `TestContext.Current.CancellationToken` to `Via`, so a cancelled
  run stops the driver.
- A spec creates the data it reads, under new ids, and never relies on the
  absence of data it did not create; the tests of a class share one
  application.
- A scenario relies only on what every level it runs at returns: an endpoint
  may return less than its use case. A behavior without output reads no
  response body.
- `Then` looks at state only through a query behavior, `Then(text, actor,
  query, input, out var result)` and a condition on `result`: at API and UI
  level there is nothing else to look at. A system without the query gets
  the query, an application service behavior like any other; until then, the
  scenario runs at the levels that can look.

The example `examples/ecommerce-dotnet/Sales/Sales.Specs/` has this shape:
`Support/SalesApp.cs`, its two levels, and `Support/SalesApi.cs`.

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
     public static readonly Behavior<(Offer, PriceChangesPolicy), IReadOnlyList<Order.StateChanged>> ConfirmPrices =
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
2. Scan with `scan_system_model`, call `get_newest_system_model` with a
   `workingFile`, and look your specs up in that file:
   `bun "${CLAUDE_PLUGIN_ROOT}/skills/shared/scripts/elements.ts" "<working file>" --kind "rule, scenario, manual_process, actor" --within "<module path>"`
   (leave out `--within` for actors and manual processes).
   Each rule, scenario, manual process and actor is there, and a diagnostic names any declaration the scan dropped and
   why.
