# NoesisVision.BddToolkit

Specs for .NET that are tests and business requirements at once. A spec
declares rules, manual processes and actors, and its test methods are
their scenarios. xunit v3 runs the scenarios, and the Noesis scanner reads
the same code into the system model: each rule with the behavior it
governs, each scenario with its steps, each manual process with the
behaviors its actors invoke.

```bash
dotnet add package NoesisVision.BddToolkit
```

The package brings `NoesisVision.TechToolkit`, whose `UseCase<TInput,
TOutput>` is the behavior of an application service, `NoesisVision.Annotations`
and the analyzers `BDD101` to `BDD107`. The domain code carries the
attributes of `NoesisVision.Annotations` (`[Aggregate]`,
`[ApplicationService]`, …), which tell the scanner what a behavior runs on.

## A spec

```csharp
public sealed class PriceConfirmation
{
    private static readonly Rule<(Offer, ExchangeRate, PriceChangesPolicy, Instant, Instant), IReadOnlyList<Order.StateChanged>> PricesOfPlacedOrderAreFinal =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task PricesCanNotBeConfirmedAfterOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the order was placed", () => _order.Place(Today))
        .When("the client confirms 900 PLN for the paper, valid until tomorrow",
            BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<OrderAlreadyPlaced>("the confirmation is refused")
        .And("the paper stays agreed at 1000 PLN",
            _order.Items is [{ PriceAgreement: Order.TemporaryAgreement { Price.Value: 1000 } }]);
}
```

- A rule, a manual process and an actor are `static readonly` fields:
  `Bdd.Rule(kind).For(behavior)`, `Bdd.ManualProcess()`, `Bdd.Actor()`.
- A scenario is a test method that returns `Bdd.Scenario()…`. It starts
  with what it illustrates, `.Rule(rule)` or `.ManualProcess(process)`,
  and then the level it runs at: `.Via(driver)`, or for a rule also
  `.On(subject)`.
- The steps are `Given`s, then rounds of `When` and `Then`; `And`
  continues the stage it stands in. A step out of order does not compile.
  An output leaves a step through `out var`.
- Each step runs when the chain reaches it, not when the scenario is awaited.
  The `Task` that the test method returns is already finished, so a failed
  step throws from its own line of the chain.
- On a subject, a `Then` takes a condition, `order.IsPlaced`, or a lambda. A
  lambda that returns a `bool`, also in a `Task`, is a condition and has to be
  true. Any other lambda only has to succeed: `() => _order.Place(Today)`.
- Names come from identifiers: `PricesOfPlacedOrderAreFinal` is "Prices of
  placed order are final". Give a name only when the identifier cannot say
  it: `Bdd.Actor("B2B client")`.

A scenario that fails lists its steps with their outputs, and marks the
failed one:

```text
Scenario "Placed order has a date" of manual process "Wholesale ordering" failed: placed.PlacedOn == Tomorrow is false.
    When the client places the order
        output: OrderPlaced { OrderId = OrderId { Value = 6f1b… }, PlacedOn = 2026-12-10T00:00:00Z }
>>  Then the order is placed tomorrow
```

## Behaviors

A spec names a behavior by a field of a static class, one class for each
building block:

```csharp
public static class OrderBehaviors
{
    public static readonly Behavior<(Offer, ExchangeRate, PriceChangesPolicy, Instant, Instant), IReadOnlyList<Order.StateChanged>> ConfirmPrices =
        Bdd.Behavior((Order order, Offer offer, ExchangeRate exchangeRate, PriceChangesPolicy policy, Instant now, Instant validUntil) =>
            order.ConfirmPrices(offer, exchangeRate, policy, now, validUntil));
}

public static class WholesaleOrderingServiceBehaviors
{
    public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder);
}
```

A behavior of a block is a lambda that makes one call on its first
parameter, the block. A behavior of an application service is the method
group of a public static method that returns a `UseCase`. Several inputs
are a tuple; none, or no output, is `Nothing`.

## Levels

A driver decides what running a behavior means, so one scenario runs at
several levels:

| Driver                                | Level               | A behavior runs                                                                |
| ------------------------------------- | ------------------- | ------------------------------------------------------------------------------ |
| `DirectDriver`, behind `.On(subject)` | building block      | on an instance the test made                                                   |
| `ContainerDriver(services)`           | application service | on its use case, or its block, from the DI container, in a scope for each step |
| `ApiDriver(http, services)`           | API                 | as an HTTP request to the endpoint of its use case                             |

```csharp
var api = new ApiDriver(CreateClient(), Services) // of the WebApplicationFactory
    .Refusals(typeof(Order).Assembly);
```

With the services of the application, the driver has its JSON options, and it
finds the route of a behavior: the one endpoint whose handler asks for its
`UseCase`. A handler that takes the input whole gets it as the body. Any other
handler gets each member of the input as its parameter of the same name, in the
route or in the query: `GetOffer(OrderId, Currency)` for
`(OrderId orderId, Currency currency, UseCase<GetOffer, OfferDetails> getOffer)`.
A behavior that needs another request, such as one that two versions of an
endpoint serve, gets it from `Map`, which wins over the endpoint:

```csharp
api.Map(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder,
    input => new HttpRequestMessage(HttpMethod.Post, "/wholesale/orders/placements/v2")
        { Content = JsonContent.Create(input) });
```

So a scenario does not notice that a route has changed. When clients rely on
the route, write a test that names it. An application that is known only by its
address has `new ApiDriver(http, json)`, with a `Map` for each behavior.

`Refusals(assembly)` makes each `DomainError` of the assembly from its code
again, both an `OperationRefusedError` and an `InvalidValueError`. It needs a
constructor without parameters or with one string, the message. `Refusal(code, () => new OrderAlreadyPlaced(…))` maps any other.

A failure of the level fails the scenario at once, even before a
`ThenThrows`: `BehaviorNotAtLevel` for a behavior the level cannot run,
`ApiRequestFailed` for an error of the application or a refusal the driver
does not map. The message of a refusal stays in the log of the application,
so a scenario that also runs at the API level checks the type of the
exception, not its message.

For an unexpected error of the application, `ApiRequestFailed` has the type,
the message and the stack trace of its exception, not only `500`. They come
from the `exception` of the problem details, which `AddErrorHandling` of the
tech toolkit writes in Development, the default environment of
`WebApplicationFactory`.

A refused input, a 400 with `errors`, becomes the exception of
`.InvalidInput(errors => new InputValidationException(errors))` (`NoesisVision.TechToolkit.Validation`), so one
scenario expects it at every level; without that mapping, `ApiRequestFailed`
lists each code by member. A missing resource, a 404 of the kind
`not-found`, becomes the exception of
`.NotFound(() => new NotFoundException("The reason is in the log."))` the same way.

Start the application once for each test class: an `IClassFixture` derived
from `WebApplicationFactory<Program>`, of the package
`Microsoft.AspNetCore.Mvc.Testing`, that fixes the level and creates the
driver. In its `ConfigureTestServices`, `services.Fake<Clock, TestClock>()`
replaces every registration of a service with one fake, a singleton, so only
the infrastructure is faked. The example in the Noesis repository,
`examples/ecommerce-dotnet/Sales/Sales.Specs/`, has this shape.

A scenario reaches a fake only through behaviors. A clock that lets time pass
is registered as itself too, and its behaviors run at the application
service level:

```csharp
services.Fake<Clock, TestClock>()
    .AddSingleton(provider => (TestClock)provider.GetRequiredService<Clock>());

public static readonly Behavior<Duration, Nothing> TimePasses =
    Bdd.Behavior((TestClock clock, Duration time) => clock.MoveForward(time));
```

## Analyzers

A spec the scanner cannot read, or one that fails as soon as it runs, does
not compile:

| Rule     | What it requires                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------- |
| `BDD101` | A scenario is the one value its test method returns, built of the steps of the toolkit               |
| `BDD102` | A rule, manual process, actor or behavior is a `static readonly` field initialized by `Bdd.*`        |
| `BDD103` | A step text is a literal, or an interpolated string whose holes are parameters, constants or statics |
| `BDD104` | The lambda of `Bdd.Behavior` is one call of a method on its first parameter                          |
| `BDD105` | A given name is a constant and a valid name, and a rule's kind is a member of `RuleKind`             |
| `BDD106` | `Bdd.Behavior(method)` names a method of an `[ApplicationService]` that returns the field's use case |
| `BDD107` | `On(subject)` is given a value of the type the behavior of the rule runs on                          |

## In the Noesis repository

```bash
dotnet test toolkits/dotnet/bdd/NoesisVision.BddToolkit.slnx
```

Noesis develops both toolkits: `bun run dev:toolkits-dotnet`, from the
repository's root, runs it on `toolkits/dotnet`, whose `.noesis/settings.json`
scans `NoesisVision.Toolkits.slnx`, both toolkits with their tests. It leaves
out the namespaces `*.Tests.*`, whose sample domains are no part of the
toolkits. Every class, struct, interface and enum of the toolkits carries an
attribute of `NoesisVision.Annotations`, so that the scan finds it: a new type
takes one too.
