# BDD toolkit for .NET: implementation guide

This project is a prototype of a BDD toolkit for .NET whose specs are tests and
business requirements at once. A scan reads the specs and adds rules,
scenarios, manual processes and actors to the system model.

The prototype proves the syntax and that it runs. This document is the guide
for turning it into a product: what the prototype is, what is decided, the
target design, and the work in order.

## 1. The prototype today

| Part | Where | State |
| --- | --- | --- |
| BDD toolkit core: `Behavior`, `Rule`, `ManualProcess`, `Actor`, scenarios, `Driver` | `toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/` | The API of phase 2; its tests in `toolkits/dotnet/bdd/test/` |
| Drivers: `DirectDriver`, `ContainerDriver`, `ApiDriver` | `toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/` | Phase 7 |
| Analyzers `BDD101` to `BDD107` | `toolkits/dotnet/bdd/src/NoesisVision.BddToolkit.Analyzers/` | Phase 6; the specs compile with them |
| Tech toolkit: `UseCase<TInput, TOutput>`, `AddBehaviorsOf`, `MapPost<TInput, TOutput>`, `Refusing<TRefusal>` | `toolkits/dotnet/tech/` | Phase 5; its tests in `toolkits/dotnet/tech/test/` |
| Behaviors that specs name, declared by hand | `WholesaleOrdering/`, `OnlineOrdering/`, `Orders/` | One class for each block, in the namespace that mirrors the block's (D13, phase 5) |
| Application services whose behaviors are static methods that return a `UseCase<TInput, TOutput>` | `Sales.Application/**/<Module>Service.cs` | Two; the scan takes a behavior's inputs and output from its use case since phase 4 (section 3.6, R9.15) |
| Rules of an aggregate and of a behavior of an application service | `Orders/PriceConfirmation.cs`, `WholesaleOrdering/OrderPlacing.cs` | 6 tests pass |
| Two manual processes at application service level and at API level | `WholesaleOrdering/WholesaleOrderingProcess.cs`, `OnlineOrdering/OnlineOrderingProcess.cs` | 8 tests pass |
| Actors that every manual process shares | `Actors.cs` | Two |
| Test host on `WebApplicationFactory`, one class fixture for each level, the API mapping, fakes | `Support/` | Specific to this example; the shape the skill recommends (phase 7) |
| A UI driver, as a spike | `examples/ecommerce-dotnet-ui-spike/` | One scenario through Playwright; not in the solution or CI (phase 7) |
| Packages `NoesisVision.TechToolkit` and `NoesisVision.BddToolkit` 0.1.0, the analyzers inside the BDD package | `toolkits/dotnet/` | Phase 8: they pack, and CI checks it; not published, so this example still references the projects |
| Rules, scenarios, actors, manual processes in the system model, the design document and the application | `server/` | Built; a scan fills them from the specs since phase 4 |
| Reading specs in a scan | `code-parsers/dotnet` (code model schema 2), `server/backend` (R12) | Phases 3 and 4 |

Run the specs with `dotnet run` in this directory.

Facts checked against the code, which the work below builds on:

- **The parser already loads specs.** `noesis-parse-csharp` on
  `MyCommerce.slnx` parses `Sales.Specs` and reports no diagnostic. No code
  is generated, so nothing has to be built before a scan.
- **The parser also reads the two toolkits as source.** `Sales.Specs` and
  `Sales.Application` reference them by path, so `NoesisVision.BddToolkit`
  and `NoesisVision.TechToolkit` are artifacts of the scan, with 211 and 7
  nodes before phase 2.
  Neither has an annotated type. Phase 4 checks that they add nothing to the
  system model. After phase 8 they are package references and leave the scan.
- **A behavior of a building block already resolves to its method.** In the
  prototype's generated code the field's initializer invoked the method of
  the block (`viaClosure`), and a hand-written lambda has the same shape. Not
  checked: what the code model holds for a method group passed to
  `Bdd.Behavior(Delegate)`, the form of a use case (phase 3).
- **The code model has no step texts.** It holds no argument-level facts
  (`docs/arch/code-model.md`, section 10). Every call of a scenario chain
  starts at the same position, so only the end of a call orders the steps.
  The system model builder cannot read a scenario from today's code model.
- **The builder returns empty lists** for `rules`, `scenarios`, `actors` and
  `manualProcesses` (`system-model-builder.ts`).
- **A behavior is declared by hand, and only its shape is checked.**
  `Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)` checks, when
  the field is first read, that the method is public and static, that its
  class is marked `[ApplicationService]`, and that it returns the use case of
  the field's type; otherwise it throws `BehaviorNotAUseCase`. A lambda of a
  building block is an expression tree, and it must be one call of a method on
  its first parameter; otherwise it throws `BehaviorNotOneCall`. Nothing
  checks that a declared behavior is a behavior of the scan.
- **At run time a behavior is its method.** `Behavior.Method` is the method
  of the use case or of the block, and two behaviors are equal when their
  methods are. Two fields that declare one method are one behavior to a rule
  and to `ApiDriver`, which keys its endpoints on the behavior. Two overloads
  are two behaviors.
- **The scanner merges overloads into one behavior**, named by the method
  (`builders/behavior.ts`); the overload with the most parameters gives its
  signature. D21 keeps overloads apart, which phase 4 changes.
- **The toolkit enforces the order of steps** by the types of the chain
  (phase 2): `Given` after `When` does not compile.
- **A step runs on the calling thread** when there is no synchronization
  context, and through `Task.Run` only when there is one. xunit v3 runs a test
  without one (measured in phase 2), so a value a step sets (an `AsyncLocal`,
  such as an ambient identity) flows on to the next step.
- **The test host built one application for each test, and could serve one
  level only**, until phase 7. `SalesTestHost` created a
  `WebApplicationFactory` in a field initializer of the test class, and
  xunit makes a new instance of the class for every test. Asking one host
  for the handler level and then for the API level threw. Phase 7 has the
  findings and the shape it now has.

Not checked: what the builder makes of the nodes of `Sales.Specs` and of the
two toolkits. None has an annotated type, so the expected answer is nothing;
phase 4 verifies it.

## 2. Decisions

"Decided" was settled in review. "Recommended" is the choice this guide
builds on and can be changed before its phase starts; section 7 lists the
ones worth a second look.

| # | Decision | Status |
| --- | --- | --- |
| D1 | The toolkit is a new product in this repository. The old BDD-toolkit-dotnet package was input for the analysis only; there is no compatibility with it. | Decided |
| D2 | A rule states its kind in the spec: `Bdd.Rule(RuleKind.Validation)`. | Decided |
| D3 | The order of steps is enforced: `Given`, then one or more rounds of `When` and `Then`. | Decided |
| D4 | The system model gets a new relation, `scenario_illustrates_manual_process`. | Decided |
| D5 | The system model gets `actor_invokes_behavior`, and loses `performs` (actor performs manual process). | Decided |
| D6 | `process_invokes_behavior` loses `order` and becomes `manual_process_invokes_behavior` (D22). Order comes back later in another form. | Decided |
| D7 | The C# parser reads the specs and writes them into a new `specs` section of the code model. The builder maps that section; it reads no call chain. | Recommended |
| D8 | The order of steps (D3) is enforced by the types of the chain, not at run time. | Decided |
| D9 | Lambda steps exist only in a scenario started with `On(subject)`. A scenario started with `Via(driver)` has no such method. | Recommended |
| D10 | A manual process does not declare its behaviors; they are derived from its scenarios. | Recommended |
| D11 | Execution stays eager: a step runs when the chain reaches it. | Recommended |
| D12 | The scanner's definition of a behavior is the only one. A behavior a spec declares that is not a behavior of the scan is reported by the builder (phase 4). | Decided |
| D13 | The behaviors a spec names are declared in the specs project: one static class for each building block, named after the block with the postfix `Behaviors` (`WholesaleOrderingServiceBehaviors`, `OrderBehaviors`), in a namespace that mirrors the block's; one field for each behavior, named as its method. An application service is one building block with many behaviors. | Decided |
| D14 | The name of a rule, scenario, process or actor is its field or method name turned into a sentence, unless the spec gives a name. | Recommended |
| D15 | A level stays a subclass of the scenario class. The scan does not report levels. | Recommended |
| D16 | Version 1 targets `net10.0` and xunit v3 only. | Recommended |
| D17 | A behavior of an application service can be a static method that returns a delegate. The scan takes its input and output from the delegate; the method's parameters are the behavior's dependencies and give no relation (section 3.6). | Recommended |
| D18 | No code is generated. An agent, following the Noesis skill, declares the behaviors with `Bdd.Behavior`: a behavior of an application service by the method that returns its use case, a behavior of a building block by a lambda of one call. | Decided |
| D19 | Rules, scenarios and drivers know a behavior by its input and output only: `Behavior<TInput, TOutput>`, `Rule<TInput, TOutput>`. The type a behavior runs on is a value, `Behavior.Subject`. | Decided |
| D20 | The toolkits live in `toolkits/dotnet/`: `tech/` is the tech toolkit, `NoesisVision.TechToolkit`, with `UseCase<TInput, TOutput>`, the DI registration of use cases and their mapping to endpoints; `bdd/` is the BDD toolkit, `NoesisVision.BddToolkit`, with its analyzers and drivers. One package each. A project's root namespace is its name. The BDD toolkit may reference the tech toolkit; the tech toolkit references nothing of Noesis. | Decided |
| D21 | A behavior is identified by the method that implements it, and by nothing else: the static method that returns a use case, or the one method a lambda calls on a building block. Any number of declarations of one method are one behavior, at run time and in the scan. Two overloads of a method are two behaviors. An overload is named by its method and the simple names of its parameter types: `ConfirmPrices(Offer, PriceChangesPolicy)`. | Decided |
| D22 | A relation added or changed from now on is named `{element}_{relation}_{element}`, with the kinds of its two ends: `scenario_illustrates_rule` (was `illustrates`), `scenario_illustrates_manual_process`, `actor_invokes_behavior`, `manual_process_invokes_behavior` (was `process_invokes_behavior`). A relation that does not change keeps its name. | Decided |
| D23 | The system model loses `has_collaborator`. A member or parameter typed by a block that does work gives no relation. | Decided |
| D24 | The Java parser does not change in version 1: it writes code model schema 1. The service reads schema 1 and 2; schema 1 has no `specs`. | Decided |

Why D7. The shape of a spec has to be read in two places: by the analyzers
that enforce it and by the scan that extracts it. Both are Roslyn work. The
alternative, argument-level facts on every `INVOKES` edge, grows every code
model, has to be written by the Java parser too, and moves C# idioms
(interpolated strings, `[InlineData]`) into a builder that names no language.

Why D8. The types give a compile error and correct IntelliSense, make "a
scenario ends with a `Then`" true by construction, and remove the ambiguity of
`And`. The overloads are written out anyway. The fallback, if the compile errors
prove unreadable, is one scenario type with a run-time guard and an analyzer.

Why D11. Eager execution is what makes an `out var` output a plain value in
the next step. A static scan needs no dry run.

Why D18. Specs are written mostly by AI agents, following a Noesis skill. An
agent finds names by reading files, and it writes a declaration as easily as
it reads one. Declarations by hand need no generator built before a build or
a scan, no step that writes files, and no rules for naming overloads. What
declarations by hand lose is the guarantee that a behavior is one of the
scan: the builder (phase 4) and the analyzers (phase 6) give it back.

Why a use case is given by its method. C# cannot infer the input and output
of `Func<T1, T2, T3, UseCase<TIn, TOut>>` from a method group (`CS0411`),
because the dependencies of the method are not known before overload
resolution. So `Bdd.Behavior` takes a `Delegate` and returns a
`UseCaseFactory`, and the field's type, `Behavior<TIn, TOut>`, converts it and
checks it. A field typed with another input or output fails when it is first
read; analyzer `BDD106` makes that a compile error.

Why D19. Only `.On(subject)` used the subject type at compile time, and a
driver needs it only as a `Type`. Without it a rule of a use case is
`Rule<PlaceOrder, OrderPlaced>`, not
`Rule<UseCase<PlaceOrder, OrderPlaced>, PlaceOrder, OrderPlaced>`. What is
lost: `.On(subject)` of the wrong type is no compile error. It throws at once,
naming the rule and both types, and analyzer `BDD107` makes it a compile
error.

Why D21. Declarations are written by hand, by more than one agent, so one
method will be declared more than once. If a field were the behavior, two
fields would give two behaviors in the scan and a driver would know only one
of them. An overload takes other inputs and may follow other rules, so it is
a behavior of its own; merged, its rules would hang on a signature that is not
its own.

## 3. Target design

### 3.1 A spec

```csharp
public sealed class OrderPlacing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order still waits for an offer",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .When("the client places the order again", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused again");
}
```

`WholesaleOrderingServiceBehaviors` is a class of the specs project (D13). It
mirrors `MyCompany.ECommerce.Sales.WholesaleOrdering.WholesaleOrderingService`,
so it is `MyCompany.ECommerce.Sales.Specs.WholesaleOrdering`, in the folder
`Sales.Specs/WholesaleOrdering/`; `OrderBehaviors` is in
`MyCompany.ECommerce.Sales.Specs.Orders`:

```csharp
namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public static class WholesaleOrderingServiceBehaviors
{
    public static readonly Behavior<CreateOrder, OrderCreated> CreateWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.CreateWholesaleOrder);

    public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder);
    // ...
}

namespace MyCompany.ECommerce.Sales.Specs.Orders;

public static class OrderBehaviors
{
    public static readonly Behavior<(Offer, PriceChangesPolicy), Nothing> ConfirmPrices =
        Bdd.Behavior((Order order, Offer offer, PriceChangesPolicy policy) => order.ConfirmPrices(offer, policy));
}
```

The name of a use case is the text of its `[Behavior]` annotation, else the
name of its method; the name of a behavior of a block is its field's. The
name is for messages only: the behavior is its method (D21), so two fields
of one method are one behavior whatever their names.

Against the prototype, only `Bdd.Rule(RuleKind.Validation)` and the second
round of `When` and `Then` are new in the syntax. Both `When` steps run the
behavior of the rule.

`RuleKind` has the six values of the system model's `RuleKind`: `Validation`,
`StateChange`, `Post`, `Computation`, `Coordination`, `Configuration`.

### 3.2 The grammar of a scenario

```text
scenario = start, { given }, round, { round } ;
round    = when, { when }, then, { then } ;
```

The first step of a stage is written `Given`, `When` or `Then`; `And`
continues the stage it stands in. A second `when` in a round is always an
`And`, and only a manual process has it. A scenario is a test only when it
ends in a `then`.

There are three families of scenario, and in each a start and four stages. A
stage is a small struct over the running scenario; a method returns the stage
that follows.

| Family | Started by | Steps it offers |
| --- | --- | --- |
| Rule on a subject | `.Rule(rule).On(subject)` | Behaviors, and lambdas on the subject |
| Rule through a driver | `.Rule(rule).Via(driver)` | Behaviors only |
| Manual process | `.ManualProcess(process).Via(driver)` | An actor and a behavior in every step |

| Stage | Methods | Next stage |
| --- | --- | --- |
| Start | `Given` | Given |
| | `When` | When, or When with output |
| Given | `Given`, `And` | Given |
| | `When` | When, or When with output |
| When | `And` (manual process only: one more action) | When, or When with output |
| | `Then`, `ThenThrows<T>` | Then |
| When with output | `And` (manual process only) | When, or When with output |
| | `Then` | Then |
| Then | `Then`, `And` | Then |
| | `When` | When, or When with output |
| | conversion to `Task` | the test ends |

- `When` in a rule scenario runs the behavior of the rule and no other. It
  may run more than once, in more than one round.
- `ThenThrows<T>` exists on the When stage only: it is about the `When`
  before it. A `When` (or a process `And` in a When stage) with `out` leads to
  the When stage with output, which has no `ThenThrows`.
- A `When` without `out` keeps an error for `ThenThrows`. A `When` with `out`
  throws at once: whoever asks for the output expects success. A `Then` after
  a kept error fails and names the `When`.
- A domain that refuses with a result type, not an exception, needs nothing
  extra: `When(..., out var result)` and `Then("is refused", result.IsRefused)`.
- The arguments of a step (an input, a condition) are evaluated before the
  step is recorded, as for any call. An exception there escapes without the
  list of steps.

### 3.3 Names

A rule, a manual process and an actor are named by their field, a scenario by
its test method. The name is the identifier as a sentence:
`PricesOfPlacedOrderAreFinal` gives "Prices of placed order are final".

- A word starts at an upper-case letter or a digit after a letter; every word
  but the first is lower-cased; a run of capitals stays as it is (`VIPClient`
  gives "VIP client"); an underscore is a space.
- A spec can give the name itself, as a string literal: `Bdd.Actor("B2B
  client")`. It is the parameter `name`; the identifier comes through a
  `[CallerMemberName]` parameter of its own (`field`, or `method` for a
  scenario), so a given name is never turned into a sentence.
- The toolkit (the `Name` shown in test output) and the parser use one
  implementation: one source file, `Shared/Sentence.cs`, which the toolkit,
  its analyzers and the parser import with `Sentence.props`, with one table
  of test cases.
- A name must be a valid `ElementName` (no `.`, no `|`). The builder replaces
  an invalid given name with the name from the identifier and reports it, as
  it does for behaviors.

A step text is a string literal, or an interpolated string. A hole that is a
parameter of the test method becomes a placeholder, `<ordered>`; a hole that
is a constant becomes its value; a hole that is a static member becomes its
name as lower-case words. Nothing else is allowed in a hole (analyzer, phase
6), so no run-time value needs to be rendered.

### 3.4 What a spec gives the system model

| In the spec | In the system model |
| --- | --- |
| A field `Bdd.Rule(kind).For(behavior)` | A rule with its `kind`, whose id is `rule`, the module of the behavior and the name; `behavior_governs_rule` from the behavior |
| A field `Bdd.ManualProcess()` | A manual process, whose id is `manual_process` and the name; its `source` is the field |
| A field `Bdd.Actor()` | An actor, whose id is `actor` and the name |
| A test method with a chain from `Bdd.Scenario().Rule(rule)` | A scenario, whose id is `scenario`, the path of the rule and the name; `scenario_illustrates_rule` |
| A test method with a chain from `Bdd.Scenario().ManualProcess(process)` | A scenario, whose id is `scenario`, the name of the process and the name; `scenario_illustrates_manual_process` |
| A step | One entry of the scenario's `steps`: `given`, `when` or `then`, and the text; an `And` takes the kind of its stage |
| A step of a process scenario, in any stage | `manual_process_invokes_behavior` and `actor_invokes_behavior`, each once for a pair |
| `[Theory]` with `[InlineData]` rows | The scenario's `examples`: the parameters as the header, the rows as rows |

- A behavior is its method (D21). Every declaration of one method gives one
  behavior, so `behavior_governs_rule`, `manual_process_invokes_behavior` and
  `actor_invokes_behavior` are each written once for each pair, however many
  fields the specs use. An overload is another behavior.
- Two fields that give the same id are one element when they agree (the same
  kind and behavior for a rule). When they disagree the first in id order
  wins and the builder reports the other.
- A rule without a scenario is still a rule. The builder reports it as
  information.
- A rule whose behavior is not a behavior of the scan (an excluded method) is
  dropped with a diagnostic, and its scenarios with it.
- A scenario method in an abstract class is one scenario, however many
  subclasses run it (D15).
- Not produced in version 1: `process_governs_rule`, and anything about
  levels.

For this example the scan must give: 3 rules, 9 scenarios (5 of rules, one
with an examples table of 2 rows; 2 of each process), 2 manual processes
("Wholesale ordering", "Online ordering"), 2 actors ("Sales representative",
"Client"), 3 `behavior_governs_rule`, 7 `manual_process_invokes_behavior` (5 of
wholesale ordering, 2 of online ordering) and 7 `actor_invokes_behavior` (the
sales representative invokes 2 behaviors, the client 5). The client is one
actor in both processes.

### 3.5 Who reads what

```text
spec (C#)
  -> C# parser: reads the shape of a spec with Roslyn      (phase 3)
  -> code model, schema 2: section `specs`, node ids only  (phase 3)
  -> system model builder: maps `specs` to elements        (phase 4)
  -> system model, design document, application            (phase 1)
```

The parser knows the toolkit by its **grammar attributes**, not by method
names or the number of overloads. The toolkit marks its own API:

- `[Declares(SpecElement.Rule | ManualProcess | Actor | Behavior)]` on the
  factory methods of `Bdd`.
- `[ScenarioStart]` on `Bdd.Scenario`, `[Illustrates]` on `.Rule(...)` and
  `.ManualProcess(...)`.
- `[Step(StepKind.Given | When | Then | Same)]` on every step method,
  every overload included. `Same` is `And`.

Within a marked call the parser finds the parts by parameter: the argument
of `text` is the text, the argument of the parameter typed `Actor` is the
actor, and the argument of the parameter typed `Behavior<,>` is the behavior
(it may be a `Behavior<,,>`). In a declaration the argument of `name` is a
given name. The `When` of a rule scenario has no behavior argument; its
behavior is the rule's.

The parser resolves a behavior to a method: the expression names a field of
type `Behavior<,>`, and the field's initializer is a call of `Bdd.Behavior`.
For a use case its argument is a method group, and the behavior is that
method of the application service. For a block it is a lambda, and the
behavior is the one method the lambda calls on its first parameter. The
method's node id is all a spec keeps of a behavior; the builder finds the
behavior through it (D21).

The same shape reader serves the analyzers (phase 6). It is one set of
`netstandard2.0` source files, `Shared/Specs/`, which the parser and the
analyzer project import with `Specs.props`.

### 3.6 Behaviors of application services as delegates

The application services of this example are static classes, one for each
module, with no handler classes. A behavior is a public static method: its
parameters are the dependencies of the behavior, and it returns the delegate
that does the work, `UseCase<TInput, TOutput>`:

```csharp
[ApplicationService]
public static class WholesaleOrderingService
{
    [Behavior("Place wholesale order")]
    public static UseCase<PlaceOrder, OrderPlaced> PlaceWholesaleOrder(
        Order.Repository orders, Clock clock, OrderEventsOutbox eventsOutbox) => async command => { /* ... */ };
}

public delegate Task<TOutput> UseCase<in TInput, TOutput>(TInput input);
```

`UseCase` is a type of the tech toolkit, `NoesisVision.TechToolkit` (D20),
so the BDD toolkit and the scanner can know it by name.

The DI container registers the delegate of each behavior on its own, and an
endpoint asks for the delegate only. Both are in the tech toolkit since
phase 5 (`AddBehaviorsOf`, `MapPost<TInput, TOutput>`). So a request, or a step of a spec at
handler level, creates only the dependencies of the behavior it runs. Only
endpoints and specs run these behaviors; no behavior calls them. A spec
declares such a behavior with `Bdd.Behavior(method)`, and its subject is the
delegate.

Before phase 4 the scanner did not know this shape: the builder took the
method as a behavior with the right name, because `[Behavior]` is on the
method, but read the dependencies as its inputs and the delegate as its
output. What it gives since (R9.15):

| In the code | In the system model |
| --- | --- |
| A public static method of an application service whose return type is a delegate | A behavior of the service, named by `[Behavior]` or by the method, as any behavior |
| A parameter of the delegate's `Invoke`, with the type arguments of the returned type put in for the type parameters of the delegate | `has_input` of the behavior: `name` and `position` from `Invoke` (`input` and 1 for `UseCase`), `to` the type argument (`PlaceOrder`) |
| The return type of the delegate's `Invoke`, with `Task<T>` unwrapped as for any behavior | `has_output` of the behavior: `OrderPlaced` |
| A parameter of the static method, a dependency of the behavior | Nothing: no `has_input`, no `has_state` |

- The delegate needs its signature in the code model: `UseCase` is a node of
  the scan, with `DelegateSignature`. A delegate from outside the scan
  (`Func<PlaceOrder, Task<OrderPlaced>>`) is a stub; check what
  `StubCollector` keeps of its signature before supporting it.
- The calls in the body of the returned lambda are the calls of the behavior:
  the parser attributes a lambda to the member around it (`BodyWalker`), so
  `behavior_invokes_behavior` needs nothing new. A test confirms it.
- Only the shape of an application service, which `IsApplicationService`
  already tells. A static method of another kind of block stays as it is.

For this example: `WholesaleOrderingService` has 6 behaviors and
`OnlineOrderingService` 2, each with one `has_input` and one `has_output`.

## 4. The work, in order

Phases 1 and 2 are independent of each other. Phase 3 needs 2, phase 4 needs
1 and 3. Phases 5, 6 and 7 need 2 and can run side by side; 6 also needs 3.
Phase 8 is last.

### Phase 1: the system model contract

D4, D5, D6, D22 and D23. It touches the contract, the design document, the
application and the skills together, because the application type-checks
against the contract. No toolkit code is needed for it.

Contract, `server/backend/src/app/system-model/system-model.ts`:

- Remove `PerformsRelation` (`performs`) and `HasCollaboratorRelation`
  (`has_collaborator`).
- Rename `process_invokes_behavior` to `manual_process_invokes_behavior`
  (`ManualProcessInvokesBehaviorRelation`), without `order`.
- Add `ActorInvokesBehaviorRelation`: `actor_invokes_behavior`, `ActorId` to
  `BehaviorId`.
- Add `ScenarioIllustratesManualProcessRelation`:
  `scenario_illustrates_manual_process`, `ScenarioId` to `ManualProcessId`.
- Rename `illustrates` to `scenario_illustrates_rule`.
- `process_governs_rule` does not change, so it keeps its name (D22).
- Add `examples` to `ScannedScenario`: null, or a `header` of names and
  `rows` of values, every row as long as the header.
- Rewrite the descriptions of `ScannedRule`, `ScannedScenario`,
  `ScannedActor` and `ScannedManualProcess`: they name feature files and
  `performs` today.
- `relation-order.ts`: the new kinds sort like the others.

Scanner, for D23: `builders/member-relation.ts` gives `has_state` only. A
member typed by a block that does work, which gave `has_collaborator`, gives
no relation; the check that names a worker inside a type that is no
collection or wrapper goes with it. `docs/arch/system-model-builder.md`,
`docs/arch/code-model.md` and
`docs/arch/system-model-coverage-ecommerce-dotnet.md` lose the relation.

Ids, `server/backend/src/app/element-id.ts` and the frontend's
`shared/model/element-id.ts`:

- A `ScenarioId` has one container or more, not two or more: a scenario of a
  process is `scenario|<process name>.<name>`.
- `ScenarioId.within` takes a `RuleId` or a `ManualProcessId`.
- A scenario id with exactly one container is a process's. A rule's has two
  or more, because a rule is in a module.

Design document, `server/backend/src/app/design-docs/design-doc.ts`:

- The relation kinds follow the contract, and the description of the
  relations a design adds names the new kinds.
- The integrity rule that ties a scenario's id to the rule it illustrates
  gets its twin for a process.
- Regenerate the JSON Schemas with `server/backend/tools/contracts.ts`.

Application, `server/frontend/src/` (propose the design with the
`design-system` skill first; a color leaves `theme.ts`, so `/design-sync` is
owed):

- `features/design-docs/people.ts`: `performersOf` goes; an actor's behaviors
  and a behavior's actors are read from `actor_invokes_behavior`; `stepsOf`
  loses its order and sorts by name.
- The model tree shows the manual processes at the top, and a process's
  scenarios under it.
- The panels: an actor's "Performs" becomes "Invokes"; a process's "Steps"
  becomes an unordered "Behaviors" and gains "Scenarios".
- The explorer draws actor to behavior, not actor to process.
- The architecture view reads the actors of a driving port from
  `actor_invokes_behavior`. Its check becomes "Every driving port is invoked
  by an actor".
- The explorer loses `has_collaborator`, which it draws as integration
  between blocks (`features/system-model/exploration-relations.ts`,
  `system-model.model.ts`, `system-model-exploration.ts`, the colors and
  words of the relation); `behavior_invokes_behavior` remains.

Skills and annotations:

- `create-design-doc` (`SKILL.md`, `references/modelling.md`),
  `update-design-doc`, `setup-dotnet-scanner`, `setup-java-scanner`: the new
  relations, no `performs`, no order.
- `code-parsers/java/annotations/.../Actor.java`: its Javadoc names
  `performs`.

Stored files, converted by one script that is not committed (no migration
code, as in the plans before this one): every `performs` together with the
`process_invokes_behavior` of its process becomes one
`actor_invokes_behavior` for each behavior; every `process_invokes_behavior`
becomes a `manual_process_invokes_behavior` without `order`; every
`illustrates` becomes a `scenario_illustrates_rule`; every `has_collaborator`
goes.

- `examples/qdoc-java/.noesis/graph/changes/2026-10-02-create-a-qdoc/2026-10-02-create-a-qdoc.design-doc.json`
- `examples/discounts-java/.noesis/graph/changes/2026-09-17-weather-based-discount/2026-09-17-weather-based-discount.design-doc.json`
- `server/frontend/test/fixtures/qdoc-create-a-qdoc.design-doc.json`,
  `server/frontend/test/fixtures/discounts-weather-based-discount.design-doc.json`
- `server/backend/tools/design-doc.example.json`
- `examples/ecommerce-dotnet/.noesis/graph/system-models/2026-12-10_15-31_b366a548.json`
  and `server/frontend/test/fixtures/discounts-java.system-model.json`, which
  hold `has_collaborator`

Edited by hand: `server/backend/test/fixtures/design-doc.fixture.ts` and
`server/frontend/test/fixtures/design-doc-outline.fixture.ts`. The files under
`plugins/claude-code/contracts/` are generated.

Tests: `system-model.spec.ts` (the new kinds accepted; `performs`,
`has_collaborator`, `process_invokes_behavior` and `illustrates` refused;
relation ends of the wrong kind refused), `element-id.spec.ts` (a scenario of
a process), `design-doc.spec.ts`, `system-model-builder.spec.ts`,
`relation-key.spec.ts`, `csharp-parser.spec.ts`, `java-parser.spec.ts` and
the support files `relations.ts` and `csharp-fixture-expectations.ts`, and
the frontend specs that name `performs` or `has_collaborator` (`people`,
`element-detail`, `design-doc-architecture`, `system-model`,
`system-model-exploration`, `search-entries`, `unit-editor`,
`design-doc-edit`).

Done when `bun run ci` is green and a design document with an actor, a
process and a scenario of the process is accepted and shown.

### Phase 2: the toolkit as a project, and its API

Move and name (D1, D16):

- `toolkits/dotnet/bdd/` and `toolkits/dotnet/tech/` (D20), each laid out
  like `code-parsers/dotnet/`: `src/`, `test/`, a solution file. Done in the
  prototype: `src/`, the solution files, and one
  `toolkits/dotnet/Directory.Build.props` for both (`net10.0`, C# 14,
  warnings as errors). Left: `test/`.
- Rename `toolkits/dotnet/patterns/` to `toolkits/dotnet/tech/`, the project
  `NoesisVision.Patterns` to `NoesisVision.TechToolkit` (its solution file
  too), and its namespace to `NoesisVision.TechToolkit`. Rename the
  namespace of the BDD toolkit from `BddToolkit` to `NoesisVision.BddToolkit`.
  Every `using` of both in this example follows, and the references by path
  of `Sales.Application`, `Sales.Specs` and the BDD toolkit.
- `src/NoesisVision.BddToolkit/`: the core, `net10.0`. Its `InputsSyntax`
  uses C# 14 extension members, so a spec project needs C# 14 in any case
  and a `netstandard2.0` core would serve nobody. It references
  `NoesisVision.TechToolkit`.
- `src/NoesisVision.BddToolkit.Analyzers/`: the analyzers of phase 6,
  `netstandard2.0`, as Roslyn requires.
- `test/NoesisVision.BddToolkit.Tests/`.
- `Sales.Specs` and `Sales.Application` reference the projects by path until
  the first release. Done.
- `.github/workflows/ci.yml`: a path filter `toolkits/dotnet/**` and a job
  for the toolkits, like `dotnet-parser`. The `dotnet-parser` filter gains
  `toolkits/dotnet/**`, because the parser's fixture will reference them.

API changes, all breaking, so all before any release:

- Done in the prototype: D19 (`Behavior<TInput, TOutput>` with `Subject`,
  `Rule<TInput, TOutput>`, `Driver.Execute<TInput, TOutput>`),
  `Bdd.Behavior(Delegate)` for a use case, and a behavior equal by its method
  (D21, phase 5).
- `Bdd.Rule(RuleKind kind, string? name = null, [CallerMemberName] string
  field = "")` (D2). `Rule<,>` carries its `Kind`. `Bdd.ManualProcess`,
  `Bdd.Actor` and `Bdd.Scenario` take a given name the same way (D14).
- The stage types of section 3.2 (D3, D8, D9). They replace `ScenarioBase`,
  `RuleScenario` and `ProcessScenario`.
- Names as sentences (D14, section 3.3), in `Name` of every element.
- The grammar attributes of section 3.5.
- `Driver.Execute(behavior, input, StepContext context)`. `StepContext`
  carries the actor (null in a rule scenario), the step text and a
  `CancellationToken`. Today a driver cannot know who acts, which the API and
  UI levels need; a context object lets the interface grow without breaking
  drivers. `Via(driver, cancellationToken)` supplies the token.
- `ThenThrows<T>(name, Func<T, bool> matches)` for the content of an error.
- Generate the arity overloads (`Bdd.Behavior` of a lambda, and every step
  of every stage) from one template, up to seven inputs. A script writes
  them into the toolkit's sources; there is no source generator.
  `Bdd.Behaviors.cs` and `InputsSyntax.cs` are written by hand today.

Behavior of a run:

- The scenario records every step as it runs. A failure names the scenario,
  lists the steps with the failed one marked, and keeps the original
  exception as the inner one. This is also what the step text is used for at
  run time.
- `Then(name, bool)` reports the source text of the condition. Add the values
  of its operands only if it can be done without an assertion library; else
  leave it.
- Waiting: keep the synchronous wait (D11). Run a step on the calling thread
  when there is no synchronization context, and through `Task.Run` only when
  there is one. Then a value a step sets flows on to the next step in the
  common case. Measure under xunit's parallel runs before settling.

Tests of the toolkit itself, in `test/`:

- every transition of the grammar that must compile, and a compile-fail test
  for each that must not (`Given` after `When`, a scenario that ends in a
  `When`, a lambda step after `Via`);
- `When` with and without `out`, with and without an error; `ThenThrows` with
  the right error, another error and no error;
- more than one round;
- the failure message;
- names as sentences, from the shared table;
- every arity.

Done when the two spec files of this example compile against the new project
with only the syntax changes of section 3.1, and all tests pass.

### Phase 3: code model schema 2 and the parser

The code model gains a section `specs` in every model file, written by the
parser (D7). A reference is always a node id.

```ts
specs: {
  rules: { node; name; kind; behavior }[]; // node: the field; behavior: the method, or null
  manualProcesses: { node; name }[];
  actors: { node; name }[];
  scenarios: {
    node; // the test method
    name;
    illustrates: { element: 'rule' | 'manualProcess'; node };
    steps: { kind: 'given' | 'when' | 'then'; text; actor; behavior; location }[];
    examples: { header: string[]; rows: string[][] } | null;
  }[];
}
```

A step keeps its actor and its behavior although the system model stores
only the text today: the order of a process (D6) will need them, and then the
parser does not change again.

Work:

- `code-parsers/dotnet/src/Noesis.Parser.Model/`: the records;
  `ParseManifest.CurrentSchemaVersion` is 2.
- The reader of section 3.5 in `toolkits/dotnet/bdd/src/Shared/Specs/`, as
  `netstandard2.0` sources linked into the parser and the analyzer project
  (which compiles them already); `code-parsers/dotnet/src/Noesis.Parser.CSharp/Specs/`
  runs it for a project that references the toolkit, while the body pass
  holds each tree's semantic model, and maps its shapes to node ids. A spec
  it cannot read is a warning of the model file (`NS2001` to `NS2010`, listed
  in `docs/arch/code-model.md`, section 11), with its location, and is left
  out; a behavior it cannot resolve is null. Code the reader fails on is
  `NS2000` for its file, never the end of the parse.
- Examples: `[InlineData]` only (D16). A `[Theory]` with another data source
  gives a scenario without `examples` and a diagnostic.
- `server/backend/src/app/scanners/code-parsers/code-model.ts`:
  `CODE_MODEL_SCHEMA_VERSION` is 2, and `specs`.
- The Java parser does not change (D24). `checkCodeModelSchema` accepts
  schema 1 and 2, the reader of the code model takes a missing `specs` as
  empty, and the message for a newer schema names both.
- `docs/arch/code-model.md`: a section for `specs`, section 10 updated, and
  "Versions" says which parser writes which schema. The compatibility table
  of the C# parser's README.
- Fixture: specs under `code-parsers/dotnet/test/fixtures/CSharpSyntax/Projection/`,
  the only fixture for C# scanner tests. It references both toolkits by path
  and xunit's attributes. Cover: a rule on a subject and through a driver, a
  process, a theory, a given name, an interpolated text with each kind of
  hole, two rounds, a use case and a lambda behavior, and each unreadable
  shape.
- The reader of a declaration: a method group passed to
  `Bdd.Behavior(Delegate)` gives no edge to the method (the field's only edge
  invokes `Bdd.Behavior`), so the reader takes the method from the call's
  method reference. A lambda gives an `INVOKES` edge with `viaClosure`, but
  the reader takes the lambda's one call the same way.
- The fixture's project references the toolkits by path; the parser's tests
  and the e2e test skip them (`--exclude-projects 'NoesisVision.*'`), so the
  toolkits are stubs as after their release and the fixture has six
  artifacts. A skipped project is still a source dependency of the artifact,
  under a versioned id.
- Regenerate the golden models (`NOESIS_UPDATE_GOLDEN=1`). The committed
  code model under `server/backend/test/fixtures/java/shop/code-model/` stays
  schema 1, as the Java parser writes it; there is no C# one.

Done when the parser's tests pass and the golden file of the fixture shows
every element of the fixture's specs.

### Phase 4: the builder, and the first scan end to end

- `server/backend/src/app/scanners/system-model-builder/builders/`: `rule.ts`,
  `scenario.ts`, `actor.ts`, `manual-process.ts` and the relations of section
  3.4. A behavior is found through the index `behaviorsOf` builds from method
  nodes, so every declaration of one method finds one behavior.
- Overloads as behaviors of their own (D21), which does not depend on the
  specs and can go first:
  - `builders/behavior.ts` stops grouping methods by name. Each method is a
    behavior, and `chosenOverloadOf` and `Behaviors.chosen` go;
    `builders/signature-relation.ts` reads the signature of every behavior.
  - A method without overloads keeps its name, so its id does not change. An
    overload is named by its method and the simple names of its parameter
    types, `ConfirmPrices(Offer, PriceChangesPolicy)`; an element name allows
    parentheses and commas, but no `.`, so a nested type gives its own name
    only. An overload with `[Behavior]` takes the annotation's name.
  - Two overloads that still get one name (two annotations with one text,
    two parameter types with one simple name) are reported, and the second
    gets ` 2` after its name.
  - The builder names no language, so Java overloads change in the same way.
  - The id of a behavior without overloads does not change; the id of an
    overloaded method does. Rescan the stored models of the examples
    (`Order.ConfirmPrices` of this example has two overloads), and edit the
    design documents of `discounts-java` and `qdoc-java` where they name an
    overloaded behavior.
  - `docs/plans/code-model-to-system-model.md`: the rule for overloads.
- `code/code-index.ts`: access to `specs`.
- Behaviors of application services as delegates (D17, section 3.6), which
  does not depend on the specs and can go first: `builders/behavior.ts` (a
  behavior carries the signature of the delegate),
  `builders/signature-relation.ts` (`has_input` and `has_output` from that
  signature); the parameters of the method give no relation. The C# fixture
  (`code-parsers/dotnet/test/fixtures/CSharpSyntax/Projection/`) gains such
  a service.
- A declared behavior whose method is not a behavior of the scan (an
  excluded method, a method of a type that is not a building block) is
  reported, and a rule or step that names it is dropped with it (D12).
- `system-model-builder.ts`: the four lists and the new relations, sorted as
  the others.
- `docs/plans/code-model-to-system-model.md`: the projection rules for
  `specs`, numbered as the others.
- Tests: `system-model-builder.spec.ts` over hand-built code models, one test
  for each rule of section 3.4, among them two fields of one method that give
  one behavior and one `behavior_governs_rule`, and two overloads that give
  two behaviors; `csharp-fixture-expectations.ts`; the toolchain end-to-end
  spec.
- Scan this example and store the model. Check the numbers of section 3.4,
  and that `Sales.Specs` and the two toolkits add no module, block or
  behavior. Update
  `docs/arch/system-model-coverage-ecommerce-dotnet.md`.

- As built: the rules are R9.2, R9.3, R9.15 and R12.1 to R12.8 of
  `docs/plans/code-model-to-system-model.md`. A step that names a behavior
  outside the scan keeps its text in the scenario's `steps`; only its
  relations are dropped. A use case is known by the id of the tech
  toolkit's `UseCase` when the toolkit is not scanned (the C# language
  profile); another delegate outside the scan, a `Func<…>`, gives the
  behavior no input and no output. The only overloaded behavior of the Java
  examples is `ProductDiscount.apply` of `discounts-java`: its stored model
  is rescanned and its as-built design document names
  `ProductDiscount.apply(DiscountedOffer)`.

Done when the application shows the rules, scenarios, process and actors of
this example. This is the point to review the syntax once more with real
output, before phases 5 to 8 build on it.

### Phase 5: behavior declarations and the tech toolkit

There is no generated code (D18). A spec project declares the behaviors its
specs name, and the tech toolkit holds the use case they run.

Done in the prototype:

- `Bdd.Behavior(Delegate)` for a use case, and the conversion of
  `UseCaseFactory` to `Behavior<TIn, TOut>`, which checks the method and
  takes the name from `[Behavior]`. It matches annotations by full name, so
  the BDD toolkit needs no package of annotations.
- `Bdd.Behavior(lambda)` for a behavior of a building block. The lambda is
  an expression tree; its one call on the first parameter gives the method,
  and anything else throws `BehaviorNotOneCall`.
- Identity by method (D21): `Behavior.Method`, and `Equals` and
  `GetHashCode` of a behavior by its method. A rule and `ApiDriver` treat two
  declarations of one method as one behavior.
- The declarations of this example in `Behaviors/`, the module classes and
  the generator deleted.
- `UseCase<TInput, TOutput>` moved from `TechnicalStuff` to the toolkit that
  phase 2 renames to `NoesisVision.TechToolkit`.

The declarations (D13):

- One static class for each building block whose behaviors specs name,
  named after the block with the postfix `Behaviors`:
  `WholesaleOrderingServiceBehaviors`, `OnlineOrderingServiceBehaviors`,
  `OrderBehaviors`. An application service is one block, so its use cases
  are one class.
- The namespace mirrors the block's: the root namespace of the block's
  project is replaced by the root namespace of the specs project.
  `MyCompany.ECommerce.Sales.Orders.Order` gives
  `MyCompany.ECommerce.Sales.Specs.Orders.OrderBehaviors`, in the folder
  `Sales.Specs/Orders/`.
- Move this example's three classes there: `Wholesale` and `Online` become
  `WholesaleOrderingServiceBehaviors` and `OnlineOrderingServiceBehaviors`,
  `Behaviors/` goes, and the specs follow.
- One `public static readonly` field for each behavior, named as its method.
  The field's type is the input and output of the method's use case, or of
  the block's method: `Behavior<PlaceOrder, OrderPlaced>`,
  `Behavior<(Offer, PriceChangesPolicy), Nothing>`.
- A behavior of a block is a lambda with typed parameters that makes one call
  on its first parameter: `(Order order, Offer offer, PriceChangesPolicy
  policy) => order.ConfirmPrices(offer, policy)`. Each overload of a method
  is its own field when specs name it, and its own behavior.
- A behavior that specs do not name is not declared.

The skill, in the section for writing specs:

- Before a spec names a behavior, find its field in the specs project; if
  there is none, add it to the class of its block, creating the class in the
  mirrored namespace if needed, in the order of the methods.
- Take the field's type from the method: the type arguments of the returned
  `UseCase`, or the parameters and the return type of the block's method,
  with several inputs as a tuple and no output as `Nothing`.
- After a change of a method's signature, build the specs project. The field
  that no longer fits fails the build (phase 6) or its first run.

The tech toolkit:

- `test/NoesisVision.TechToolkit.Tests/`, a README, a CI job with the path
  filter `toolkits/dotnet/**`, and the package of phase 8.
- Move from this example: the registration of every use case of an
  application service in the DI container (`AddBehaviorsOf`,
  `Startup/BehaviorRegistration.cs`) and the mapping of a use case to a POST
  endpoint (`MapPost<TInput, TOutput>`, `Startup/UseCaseEndpoints.cs`). They
  join `UseCase` in the one package (D20), which then needs the framework
  reference `Microsoft.AspNetCore.App`.
- Tests: two behaviors with one input type are refused; a use case resolved
  from the container creates only its own dependencies; a refusal of the
  domain is 422.

Tests, in `toolkits/dotnet/bdd/test/`:

- `Bdd.Behavior(Delegate)`: a use case gives its annotated name, and its
  method name without an annotation; each refusal (not static, not public,
  a class without `[ApplicationService]`, another use case, a lambda) throws
  `BehaviorNotAUseCase` with the method in the message.
- `.On(subject)` with the wrong type throws and names the rule and both
  types.
- Two declarations of one method, of a use case and of a block, are equal,
  and a rule over each is equal; two overloads are not; `ApiDriver` runs a
  behavior through a declaration other than the one it was mapped with.
- A lambda that is not one call on its first parameter throws
  `BehaviorNotOneCall`.
- `DirectDriver` and `ContainerDriver` find the subject by `Behavior.Subject`.

Done when the specs of this example run with the toolkits as projects of
their own, the tests above pass, and the skill describes the declarations.

- As built:
  - The declarations are `WholesaleOrdering/WholesaleOrderingServiceBehaviors.cs`,
    `OnlineOrdering/OnlineOrderingServiceBehaviors.cs` and
    `Orders/OrderBehaviors.cs`; `Behaviors/` is gone.
  - The skill is `plugins/claude-code/skills/write-dotnet-specs`; it is new,
    since no skill wrote .NET specs before.
  - The tech toolkit has `AddBehaviorsOf` (a second behavior of one input
    type throws `InvalidOperationException`), `MapPost<TInput, TOutput>`,
    and `UseCaseEndpoints.Refusing<TRefusal>`, an endpoint filter that
    answers a refusal with 422 and problem details whose `code` is the
    refusal's type name. Its tests and README are in `toolkits/dotnet/tech/`.
  - The test of `ApiDriver` and of `ContainerDriver` comes with phase 7,
    which moves both drivers into the toolkit.

### Phase 6: analyzers

The parser reads the specs statically, so their shape is enforced at compile
time, by the shape reader of phase 3. D8 and D9 already make three of the
earlier candidates compile errors: the order of steps, a lambda step in a
driver scenario, and a scenario that ends in a `When`.

| Id | Rule |
| --- | --- |
| `BDD101` | A scenario that is built must be the one value its test method returns, built of the toolkit's steps. A chain kept in a local or left as a statement loses its last check, and a step of the spec's own or a second scenario cannot be read by the scan. |
| `BDD102` | A rule, process, actor or behavior is a `static readonly` field initialized by `Bdd.*`, and a scenario, step or rule names it by that field. A rule names its behavior with `For`, and a behavior is a method group or a lambda. |
| `BDD103` | A step text is a string literal, or an interpolated string whose holes are parameters of the test method, constants or static members. |
| `BDD104` | The lambda of `Bdd.Behavior` is one call on its first parameter: the run-time check of `BehaviorNotOneCall`, at compile time. |
| `BDD105` | A given name is a constant and a valid element name, and the kind of a rule a member of `RuleKind`. |
| `BDD106` | `Bdd.Behavior(method)` names a public static method of a class marked `[ApplicationService]` that returns the `UseCase` of the field's type: the run-time check of phase 5, at compile time. |
| `BDD107` | `.On(subject)` is given a value of the type the behavior of the rule runs on (D19): the type its lambda takes, or its use case. A rule of another project, and a subject of `object`, `dynamic` or a type parameter, are not checked. |

Each has a test for the code it accepts and the code it reports. A fixture of
the parser and a test of an analyzer use the same unreadable shapes, so the
two cannot drift.

The shape reader asks for the semantic model of a tree that declares a field
a spec names (`SpecShapeReader`'s `semanticModelOf`). Inside an analyzer that
is `Compilation.GetSemanticModel`, which RS1030 reports; suppress it there
with the reason, or give the reader the models the analysis context already
has.

- As built:
  - One analyzer, `SpecAnalyzer` in `NoesisVision.BddToolkit.Analyzers`,
    with one shape reader per compilation for all seven rules, every rule an
    error. It reports what the shape reader cannot read, with the reader's
    message (BDD101 to BDD105); each kind of problem has its rule, listed
    one by one, and a kind without one fails a test. A behavior that is
    neither a method group nor a lambda is BDD102. A given name that is no
    element name is BDD105. BDD106 gives the messages of the run-time check
    and accepts a use case whose tuple names differ. BDD107 reports a
    subject whose type cannot be the one the rule's behavior runs on: the
    type the lambda takes (`Behavior.Subject`), or the use case.
  - Generated code is not analyzed.
  - RS1030 is suppressed in `SemanticModels`, with the reason: the reader
    reads a field a spec names in the tree of this compilation that
    declares it, once per compilation. A field of another project is read as
    declared outside the source, in the IDE as in a build.
  - `test/NoesisVision.BddToolkit.Analyzers.Tests` compiles specs with
    Roslyn. Each rule has a test of the code it accepts and of the code it
    reports. One test compiles the parser's fixture: every member of
    `UnreadableSpecs.cs` that cites a warning `NS20xx` is reported by its
    rule, and the readable specs by none, except the given name the fixture
    keeps for the scan to replace. NS2010 and NS2013 are about xunit, not
    the toolkit, and have no rule. The parser's test of the same fixture
    reads its expected warnings from the same doc comments. An analyzer that
    throws fails every test.
  - The specs of this example compile with the analyzers, by a project
    reference of type `Analyzer`, until phase 8 ships them in the package.

### Phase 7: drivers

- `ContainerDriver` and `ApiDriver`, moved from `Support/` into
  `NoesisVision.BddToolkit` (D20). They need
  `Microsoft.Extensions.DependencyInjection.Abstractions` and the HTTP client
  of the platform, not ASP.NET Core. Their tests, deferred from phase 5:
  `ApiDriver` runs a behavior through a declaration other than the one it
  was mapped with, and `ContainerDriver` finds the subject by
  `Behavior.Subject`.
- `DomainError` of this example has no message, so its problem details have
  no `detail` and one `code` for every refusal. Give the refusals that a
  spec tells apart a type or a message of their own.
- Errors at API level: one status code maps to one exception type today.
  Read problem details by default, and let the driver declare the mapping
  from an error code to an exception.
- Actors at API level: `StepContext.Actor` reaches the driver (phase 2). The
  driver maps an actor to credentials; the mapping is declared with the
  endpoints.
- Outputs differ by level: a behavior of an application service returns an
  event, an endpoint may return less. Define that a scenario may rely only on what every level it runs at
  returns, and that a behavior without output maps to an empty response.
- A behavior with no endpoint at a level fails the scenario, with a message
  that names the behavior and the level. Skipping would hide a gap.
- `Then` through a query behavior is the only way to look at state at API and
  UI level. Document it, with the pattern for a system that lacks the query.
- A UI driver as a spike (Playwright, one scenario of this example), before
  1.0.0 is tagged. Its only purpose is to prove that `Driver` and
  `StepContext` are enough when the UI shows an output and does not return
  it. If they are not, the interface changes while it still can.

#### The test host

This part is about `Support/SalesTestHost.cs` of this example, and about the
pattern the toolkit's README will recommend. It depends on no other phase and
can be done first.

What the host does today. `SalesTestHost` holds
`new WebApplicationFactory<Program>().WithWebHostBuilder(...)`. Each test
class creates it in a field initializer, so every test builds a whole
application: the DI container, the configuration, logging, and Kestrel at API
level (about 0.25 s, 0.5 s with Kestrel).

Findings, from the source of `WebApplicationFactory` and the Microsoft
documentation, not from a failing run:

| Finding | Consequence |
| --- | --- |
| `UseKestrel()` throws `InvalidOperationException` once the server has started, and `Services` starts it. | `DriverAt(Level.Handler)` and then `DriverAt(Level.Api)` on one host throws; so does `DriverAt(Level.Api)` twice. Only the `field ??=` cache in `V10_Process` hides it. A host serves one level, chosen before it starts. |
| `Dispose()` blocks on `DisposeAsync()`, which awaits `host.StopAsync()`. | The test class should dispose asynchronously; xunit v3 awaits `IAsyncDisposable` on test classes and fixtures. |
| `WithWebHostBuilder` returns a new factory that the one it was called on tracks and disposes. | The root factory is dropped and never disposed. It starts nothing, so nothing leaks today. |
| `WithWebHostBuilder` on a factory that `WithWebHostBuilder` returned is tracked by nobody. | Whoever makes such a factory for one spec disposes it. |
| `StartServer()` is check-then-initialize without a lock. | A host shared by tests that run in parallel must be started before the first of them, not lazily by `Services` or `CreateClient`. |
| The factory keeps every client of `CreateClient()` and disposes it. | Nothing to fix. |
| With Kestrel, `Server` throws `NotSupportedException` but `Services` works. | `ContainerDriver` works on a Kestrel host too. |
| The console logger is on: every request writes `info:` lines. | Cost in every test, and noise in the output of a run. |
| Every host loads its configuration with reload on change, which holds a file watcher. | Many hosts that are not disposed can reach the inotify limit on Linux. This is an inference from general reports; no source ties it to `WebApplicationFactory`. |
| `InMemoryOrders` keeps its state in a `Dictionary`. | Correct for one test at a time, wrong for a host shared across classes. |

The Microsoft documentation shares one factory for a test class through
`IClassFixture`, puts shared configuration into a class derived from
`WebApplicationFactory` (`ConfigureWebHost`), and keeps `WithWebHostBuilder`
for what one test adds. It says nothing about parallel runs, the cost of
starting a host, or Kestrel.

Target shape:

```csharp
public abstract class SalesApp(Level level) : WebApplicationFactory<Program>, IAsyncLifetime
{
    public Driver Driver { get; private set; } = null!;

    protected override void ConfigureWebHost(IWebHostBuilder web) => web
        .ConfigureLogging(logging => logging.ClearProviders())
        .ConfigureTestServices(services => services.Fake<Order.Repository, InMemoryOrders>() /* ... */);

    public ValueTask InitializeAsync()
    {
        if (level == Level.Api) UseKestrel(kestrel => kestrel.Listen(IPAddress.Loopback, 0));
        StartServer();
        Driver = level == Level.Api ? ApiDriverOf(CreateClient()) : new ContainerDriver(Services);
        return ValueTask.CompletedTask;
    }
}

public sealed class SalesAtApplicationServiceLevel() : SalesApp(Level.ApplicationService);

public sealed class SalesAtApiLevel() : SalesApp(Level.Api);

public sealed class OrderPlacing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    // ... .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver)
}
```

- The level is fixed when the host is made, so the two calls that throw
  today cannot be written.
- The host starts in `InitializeAsync`, before any test, and xunit disposes
  it through `DisposeAsync`, which `WebApplicationFactory` already has.
- One host for a test class. xunit runs the tests of one class one after
  another, so a class fixture brings no concurrency into the host.
- A level stays a subclass of the scenario class (D15): the abstract class
  takes a `Driver`, and each subclass names its fixture.
- Isolation without a reset: a spec creates the data it reads, under new ids,
  and never relies on the absence of data it did not create. The specs of
  this example already do.
- One host for the whole assembly (`AssemblyFixture` of xunit v3) is the next
  step when the number of spec classes makes the start of a host matter. It
  needs the fakes to be safe for concurrent use (`ConcurrentDictionary` in
  `InMemoryOrders`).
- A spec that needs other fakes makes its own host with `WithWebHostBuilder`
  on the shared one, which then disposes it.
- Turn off reload on change for the configuration of a test host, after
  checking which host setting the application's builder honors.

Done when no spec creates a `WebApplicationFactory` itself, the fourteen specs
pass, and a run prints no request log.

Sources:
[Integration tests in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests),
[`WebApplicationFactory.cs`](https://github.com/dotnet/aspnetcore/blob/main/src/Mvc/Mvc.Testing/src/WebApplicationFactory.cs),
[`WebApplicationFactory.UseKestrel`](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.mvc.testing.webapplicationfactory-1.usekestrel).

- As built:
  - `ContainerDriver` and `ApiDriver` are in `NoesisVision.BddToolkit`. They
    use the DI abstractions and `HttpClient`, no ASP.NET Core type; the
    toolkit gets the framework through the tech toolkit anyway (section 7,
    item 2).
  - `ContainerDriver` resolves `Behavior.Subject` in a scope of its own for
    each step.
  - `ApiDriver` is declared once, before its first step: `Map` the request
    of each behavior, from its input and optionally the step;
    `Refusal(code, detail => exception)` the exception a refusal becomes
    again, read from the `code` and `detail` of the problem details; and
    `As(actor, ...)` the credentials of an actor, synchronous or not. A step
    of an actor without credentials sends none, given a client without
    cookies or redirects, which `SalesApp` makes.
    - The output is read with the JSON options given, else those of the
      web. A behavior whose output is `Nothing` reads no body, so its
      endpoint may answer 204; one with output fails on a response without
      a body.
    - An error that is no mapped refusal, a missing route included, is
      `ApiRequestFailed`, with the status, the code and the detail, else the
      title.
    - A refusal's code is the name of its own type; a subclass needs a
      mapping of its own.
  - A driver that cannot run a behavior throws `BehaviorNotAtLevel`, which
    names the behavior and the level (`DriverLevel`). `DirectDriver` throws
    it too, and `ContainerDriver` when the container cannot create the
    subject. It and `ApiRequestFailed` are `LevelFailed`, which fails the
    scenario at once, even in a `When` before a `ThenThrows`.
  - A type in a message is written as C# writes it: `UseCase<string, int>`.
  - Toolkit tests: `ContainerDriverTests` and `ApiDriverTests`. The latter
    runs on a test server of the tech toolkit's endpoints. A behavior runs
    through a declaration other than the one it was mapped with.
  - `DomainError` keeps no message: the specs of this example tell no two
    refusals apart, so `Refusal(nameof(DomainError), _ => new DomainError())`
    is enough. A spec that tells refusals apart needs a type or a message of
    their own for each.
  - The test host has the target shape:
    - `SalesApp(Level)` has two levels, `SalesAtApplicationServiceLevel` and
      `SalesAtApiLevel` (`Level.Handler` is renamed), each the class fixture
      of the classes that run at it.
    - `SalesApi` maps the behaviors to the endpoints.
    - Logging is cleared. `hostBuilder:reloadConfigOnChange=false` turns off
      the file watchers, checked against the providers of the built
      configuration.
    - `InMemoryOrders` uses `ConcurrentDictionary`. Each test class still
      has an application of its own; that is for one application shared by
      the assembly, the next step.
    - The scenarios pass the test's cancellation token to `Via`.
    - No spec creates a `WebApplicationFactory`, the fourteen specs pass,
      and a run prints no request log.
  - The skill documents the rest: that a scenario relies only on what every
    level returns, and that `Then` looks at state through a query behavior,
    with the pattern for a system that lacks the query.
  - The UI spike, `examples/ecommerce-dotnet-ui-spike/`, passes with a local Chromium
    (`PLAYWRIGHT_CHROMIUM`): Playwright 1.66 wants a browser build this
    machine did not have, and an older one works. A `UiDriver` of the spike
    maps a behavior to a function of the page, the input and the
    `StepContext` that returns the output. `Driver` and `StepContext` are
    enough, with no change.
    - What a page does not show, the output cannot have: the mapping builds
      `CartPriced` from the input and the quotes on the page, and leaves
      `PricedOn` at its default. Nothing stops a scenario from relying on
      such a field at the UI level. That is the rule above, checked by
      running the scenario at each level, not by a type.

### Phase 8: release

- Packages: `NoesisVision.TechToolkit` and `NoesisVision.BddToolkit` (the
  core and the drivers, with the analyzers as analyzers of the same package,
  depending on `NoesisVision.TechToolkit`).
- A release workflow like `release-java.yml`, for both toolkits.
- A README for writing specs, and a section in `setup-dotnet-scanner`.
- This example moves to package references. `nuget.config` here allows
  nuget.org only, so the packages have to be published first.
- The stored system model of this example, scanned with the released parts.
- The grammar generator goes once the syntax is settled (after the review at
  the end of phase 4 and the drivers of phase 7), at the latest before this
  release: delete `toolkits/dotnet/bdd/tools/GenerateGrammar.cs` and its CI
  step, keep its output as plain source (`Generated/*.g.cs` renamed to
  `.cs`, without the auto-generated header), and simplify those files
  where hand-written code reads better.

As built:

- Both toolkits pack, version 0.1.0 for both from
  `toolkits/dotnet/Directory.Build.props`, with a README each, XML
  documentation, the analyzer's included. The assembly version
  is 0.0.0.0 and moves with a breaking major only, so an upgrade keeps the
  id of the library in a scanned model. A Release build is a
  `ContinuousIntegrationBuild`, so no path of the machine that packed it
  ends up in the assemblies. No symbol package while the toolkits are an
  internal proof of concept. `NoesisVision.BddToolkit` depends on
  `NoesisVision.TechToolkit` and carries `NoesisVision.BddToolkit.Analyzers.dll`
  in `analyzers/dotnet/cs`; the analyzer project is not a package of its
  own. A project that references the package from a local folder gets
  `BDD102` for an actor in a field that is not `readonly`.
- No release workflow: the packages are published by hand, from a clean
  commit:

  ```bash
  dotnet pack toolkits/dotnet/tech/src/NoesisVision.TechToolkit -c Release -o packages
  dotnet pack toolkits/dotnet/bdd/src/NoesisVision.BddToolkit -c Release -o packages
  dotnet nuget push "packages/*.nupkg" --source https://api.nuget.org/v3/index.json --api-key <key>
  ```

  The CI job of the toolkits packs both and checks that the analyzers are
  in the BDD package and not a dependency of it. `BDD101` to `BDD107` are
  shipped in release 0.1.0 of `AnalyzerReleases.Shipped.md`.
- Both are on nuget.org. `Sales.Application` references
  `NoesisVision.TechToolkit` and `Sales.Specs` references
  `NoesisVision.BddToolkit` as packages, the analyzers coming with the
  latter; no project of the example references the toolkits by path. The
  stored system model is scanned with them.
- The generator is gone. Its output is plain source: `Bdd.Behaviors.cs` and
  `RuleInputs.cs`, and one folder for each family of stages
  (`RuleOnSubject/`, `RuleViaDriver/`, `ManualProcessViaDriver/`) with one
  file for each stage, a partial of the family's class. The comment of the
  template on the grammar is on `NewScenario`. The code is the generator's
  word for word: the overloads are as plain as hand-written ones, so there
  was nothing to simplify. One change reaches users: the generated files
  compiled without nullable annotations, so their string parameters were
  oblivious, and now they are non-nullable, like the rest of the API.
- `Sentence.cs` and the shape reader in `src/Shared/` are imported with one
  `<Import>` of `Sentence.props` or `Specs/Specs.props`, not linked
  file by file, path by path. The toolkit imports the first, its tests the second, the
  analyzers and the parser both.
- `toolkits/dotnet/bdd/README.md` is the guide for writing specs, and the
  README of the package. `setup-dotnet-scanner` has a section on specs, and
  no longer says that the scanner reads no rule or scenario.
- Found in the review: a namespace that `namespacesToExclude` names kept its
  specs, against R3.2. The builder now drops them as it drops an excluded
  field (R12.1).

## 5. Not in version 1

- NUnit, MSTest and TUnit. The conversion to `Task` works in all of them; the
  examples attributes of each need the parser.
- `[MemberData]` and other data sources for an examples table.
- A fully asynchronous chain.
- Generic use cases and generic methods of building blocks as behaviors.
- A shared test host as a toolkit feature. The pattern of phase 7 is
  documented, and written by hand in each specs project.
- An API mapping derived from the application's endpoints.
- A configurable list of building block attributes.
- Levels in the system model (D15).
- A declared list of behaviors for a manual process (D10).
- `process_governs_rule` from specs, and the order of a process (D6).
- Actors from a `[Actor]` annotation on a behavior. With D5 such an
  annotation maps naturally to `actor_invokes_behavior`; it is a change of
  the builder and the annotation packages, not of the toolkit.

## 6. The example application

Changes made to `ecommerce-dotnet` for the prototype, to be reviewed as
changes to the example:

- The command and query handlers of wholesale and online ordering are two
  application services, `WholesaleOrderingService` and
  `OnlineOrderingService` (section 3.6). `CommandHandler` and `QueryHandler`
  of `TechnicalStuff` are gone. `UseCase<TInput, TOutput>` is new, in the
  tech toolkit (`toolkits/dotnet/tech/`), which `Sales.Application`
  references by path.
  `Fulfillment/OrderPlacedHandler`, an event handler whose behaviors throw
  `NotImplementedException`, is unchanged.
- `Startup/Program.cs` registers the behaviors of both services with
  `AddBehaviorsOf` of the tech toolkit, and their domain services. It maps
  five `/wholesale/orders` endpoints and two `/online` endpoints; a POST
  endpoint is `MapPost<TInput, TOutput>(pattern)`, and a refusal of the
  domain is 422 with problem details (`UseCaseEndpoints.Refusing<DomainError>`). The
  endpoints sit in `Program.cs`; they may belong in the adapters project as
  in-adapters.
- `Startup/Startup.csproj` grants `InternalsVisibleTo` to `Sales.Specs`.
- `Sales.Domain/Pricing/Offer.cs`: `Equals` compared two new arrays by
  reference, so confirming an offer refused every offer. It now compares the
  quotes. Found by the process scenario.
- The module classes of `Sales.Application`, empty static classes that the
  generated behaviors hung on, are deleted with the generator. The behaviors
  specs name are declared in `Sales.Specs`, one class for each block in the
  namespace that mirrors the block's (D13).
- `AllowPriceChangesIfTotalPriceIsLower`, the policy for VIP clients, throws
  `InvalidOperationException` instead of refusing: `Aggregate` without a seed
  over no quotes. On the first confirmation `Order` passes no old quotes, and
  later the policy keeps only old quotes equal to new ones, which is none when
  a price changed. Found by reading the code. Write the rule and its scenario
  first, then fix it.
- `examples/README.md` still describes five projects and no tests.
- `Actors.cs` holds the actors of every manual process, so the client of
  wholesale ordering and of online ordering is one actor.
- The files `V9_Rules.cs`, `V10_Process.cs` and `V10_OnlineProcess.cs`, left
  from the syntax study, are renamed after what they specify in phase 2:
  `Orders/PriceConfirmation.cs`, `WholesaleOrdering/OrderPlacing.cs`,
  `WholesaleOrdering/WholesaleOrderingProcess.cs` and
  `OnlineOrdering/OnlineOrderingProcess.cs`.
- `Level.Handler` is `Level.ApplicationService` since phase 7: the level
  whose subject is the use case of a behavior from the DI container. "Handler
  level" in the earlier parts of this guide names it.
- `BddToolkit/` has moved to `toolkits/dotnet/bdd/`, and
  `../../BddToolkit.Generator/` is deleted. The `Support/` drivers are the
  toolkit's since phase 7.
- `Support/SalesTestHost.cs` is gone. `Support/SalesApp.cs` and its two
  levels are the class fixtures of the specs, and `Support/SalesApi.cs` maps
  the behaviors to the endpoints (phase 7, "The test host").
- `examples/ecommerce-dotnet-ui-spike/` is the UI spike of phase 7, beside
  the example so that a scan of it does not see the spike: a cart page that
  the spike adds to the application, and one scenario of online ordering
  through it. Delete it, or make it the example of a UI level, before 1.0.0.

## 7. To confirm

These are choices of this guide, not of the review. Each is cheap to change
before its phase and costly after.

1. **The drivers in `NoesisVision.BddToolkit`** (D20, phase 7). "One package
   each" is read as no `NoesisVision.BddToolkit.AspNetCore`. The drivers need
   no ASP.NET Core, only the abstractions of the DI container.
2. **ASP.NET Core in the tech toolkit** (D20, phase 5). The mapping of a use
   case to an endpoint makes `NoesisVision.TechToolkit` reference
   `Microsoft.AspNetCore.App`, and so does every project that uses
   `UseCase`, `Sales.Application` included. The alternative keeps the
   mapping in a second package.
3. **The mirrored namespace of a behavior class** (D13, phase 5): the root
   namespace of the specs project in place of the block project's, so
   `OrderBehaviors` is in `MyCompany.ECommerce.Sales.Specs.Orders`. The
   alternative puts it in the block's own namespace,
   `MyCompany.ECommerce.Sales.Orders`, where specs find it without a `using`.
4. **`process_governs_rule` keeps its name** (D22, phase 1), because it does
   not change in version 1. Beside `manual_process_invokes_behavior` it
   reads as another kind of process.
