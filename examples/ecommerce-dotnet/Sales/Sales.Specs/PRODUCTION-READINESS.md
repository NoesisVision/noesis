# BDD toolkit prototype: what is left before production

This project is a prototype of a BDD toolkit for .NET whose specs are tests and
business requirements at once. The Noesis scanner is meant to read the specs
and add rules, scenarios, processes and actors to the system model.

The prototype proves the syntax and that it runs. It is not a product. This
document lists what has to be done before it can be one.

## What exists

| Part | Where | State |
| --- | --- | --- |
| Toolkit core: `Behavior`, `Rule`, `ManualProcess`, `Actor`, scenarios, `Driver` | `BddToolkit/` | Prototype, inside the specs project |
| Behavior catalog generator | `../../BddToolkit.Generator/` | Prototype |
| Rules of an aggregate and of a handler | `Variants/V9_Rules.cs` | 6 tests pass |
| A manual process at handler level and at API level | `Variants/V10_Process.cs` | 4 tests pass |
| Test host on `WebApplicationFactory`, drivers, fakes | `Support/` | Specific to this example |
| Scanner support for specs | nowhere | Not started |

Run the specs with `dotnet run` in this directory.

## Decisions to make first

These change the public API, so they come before any packaging.

1. **Direction and names of the relations.** The scanner is to produce
   "Behavior governs Rule", "Scenario illustrates Rule", "Scenario illustrates
   ManualProcess", "Actor invokes Behavior" and "ManualProcess invokes
   Behavior". Confirm the direction of the first one and how each maps onto the
   knowledge graph schema.
2. **One definition of "behavior".** The generator takes public methods of
   types marked `[Aggregate]`, `[Entity]`, `[DomainService]`,
   `[ApplicationService]` or `[Factory]`. The scanner has its own rule. Both
   must use the same one, written down once.
3. **Leaf names of handler behaviors.** The catalog names them after the
   method (`PlaceOrderHandler.Handle`). The alternative is the text of the
   `[Behavior("Place wholesale order")]` annotation. Choose one.
4. **Lambda steps in driver-based scenarios.** A scenario that runs through a
   driver must not reach into the application, or it cannot run at API or UI
   level. Today nothing stops a lambda `Given` there. Decide whether the type
   system should forbid it (separate scenario types) or an analyzer.
5. **Should a manual process declare its behaviors?** Today a process accepts
   any behavior, and the scanner derives "ManualProcess invokes Behavior" from
   its scenarios. A declared list would be checkable but is more to maintain.
6. **How a level is chosen.** Today each level is a subclass of the scenario
   class. Alternatives: a fixture parameter, an environment variable, a test
   trait. This also decides how the scanner reports levels.
7. **Eager execution.** Steps run as the fluent chain is evaluated. This is
   what makes `out var` outputs plain values. Confirm it, because it rules out
   building a scenario without running it (dry runs, listing steps at run
   time).

## Toolkit core

- Move `BddToolkit/` into its own project and decide its relation to the
  existing BDD-toolkit-dotnet package: a new major version or a new package.
- Decide the target frameworks. The prototype uses C# 14 extension blocks and
  `field`; a `netstandard2.0` target needs another way to write the arity
  overloads.
- Generate the arity overloads (`Bdd.Behavior`, `When`, `Given`, `And`,
  `Then`) instead of writing them by hand, and raise the limit of three inputs.
- Async: a step waits with `Task.Run(...).GetAwaiter().GetResult()`. Measure
  it under parallel test runs, and decide whether a fully async chain is
  needed for UI drivers.
- Cancellation: pass the test framework's cancellation token to drivers.
- Failure messages: name the scenario, the step and its position; keep the
  original exception and its stack trace. Today only `Then` conditions and
  `ThenThrows` name their step.
- `ThenThrows`: add a check of the error's content (message, code), and decide
  what a "business refusal" is when the domain does not use exceptions (result
  types).
- A `When` with `out` throws at once on an error, a `When` without it keeps
  the error for `ThenThrows`. Document this, or find a form that does not
  depend on the presence of `out`.
- `Then(name, bool)` reports the source text of a false condition. Add the
  values that made it false, or integrate an assertion library.
- A scenario that is built but not returned from the test method loses its
  last check. Ship an analyzer for it (see below).
- Support the other test frameworks (NUnit, MSTest, TUnit): the return type
  that makes the last check run, and the examples table attributes.
- Remove the step name parameters' "unused" status: either use them in failure
  messages and test output, or state that they exist for the scanner only.
- Unit tests of the toolkit itself. The prototype has none; the guards were
  checked once by hand.

## Drivers and levels

- Publish `ContainerDriver` and `ApiDriver` as an ASP.NET Core integration
  package. Today they live in `Support/` of this example.
- API driver: error mapping is one status code to one exception type. Design a
  general mapping (problem details, error codes) and a way to declare it.
- API driver: authentication and the identity of the acting actor. An actor is
  only a name today; at API and UI level it has to become a user with
  credentials and permissions.
- UI driver: not prototyped. Build one (Playwright) to prove that the `Driver`
  interface is enough, in particular for outputs that the UI shows instead of
  returning.
- Outputs differ by level: a handler returns an event, an endpoint may return
  less. Define what a driver must return and what a scenario may rely on.
- `Then` through query behaviors is the only way to look at state at API and
  UI level. Check that real systems have the queries the scenarios need, and
  what to do when they do not.
- Host lifetime: each test starts its own application (about 0.25 s, 0.5 s
  with Kestrel). Offer a shared host with per-test isolation of state.
- Behaviors that have no endpoint at a level: decide between skipping the
  scenario at that level and failing it.

## Source generator

- Make it cache-friendly: reduce the referenced assemblies to an equatable
  model before generating. Today it regenerates on every change of the
  compilation.
- Make the list of building block attributes and the input limit
  configurable, and share the definition with the scanner (decision 2).
- Diagnostics: report what was skipped and why (more than three inputs,
  `ref`/`out`, inaccessible types, generic methods), instead of skipping in
  silence.
- Building blocks that are `internal`: document the `InternalsVisibleTo`
  requirement or generate around it.
- Generic building blocks and generic methods are skipped. Decide whether they
  are needed.
- Overload names (`ConfirmPricesWithAgreementExpiresOn`, `ApplyOnOffer`) are
  stable only while the overload set is. Decide whether a rename of a
  parameter may break specs.
- Shorten rule declarations. A rule field spells out
  `Rule<Order, (Offer, PriceChangesPolicy), Nothing>`; the generator could
  emit type aliases or the rule's type.
- Tests: snapshot tests of the generated code and a test that it compiles.
- Package it as an analyzer in the toolkit's NuGet package.

## Analyzers

The scanner reads the specs statically, so their shape has to be enforced at
compile time. None of these exist yet.

- A test method that builds a scenario must return it.
- Behaviors, rules, processes and actors must be `static readonly` fields, or
  generated.
- A step name must be a string literal or an interpolated string whose holes
  are literals, constants, test method parameters or named static members.
- No lambda steps in a scenario that runs through a driver (decision 4).
- A rule scenario has exactly one behavior in `When`; this is true by
  construction today and must stay true when the API grows.

## Scanner

Nothing is implemented. The specs were shaped so that every element is a
symbol at a fixed argument position and no data flow analysis is needed.

- Find scenarios: test methods whose body is a chain that starts with
  `Bdd.Scenario()`.
- Read rules, behaviors, processes and actors from their fields, and resolve a
  behavior to the method of the building block it calls.
- Produce the five relations of decision 1.
- Read steps: the keyword is the method name, the name is the first argument.
- Find the other behaviors a step uses: calls inside step lambdas, and
  optionally through helper methods of the test assembly. Decide how deep to
  follow.
- Examples tables: test method parameters as the header, `[InlineData]` rows
  as the rows, interpolation holes as placeholders. Decide whether
  `[MemberData]` and other data sources are supported.
- Run-time values in step names (an id returned by an earlier step) cannot be
  rendered. Decide what the scanner shows for them.
- Levels: report at which levels a scenario runs (decision 6).
- Extend the code model and the knowledge graph schema with scenario, step,
  rule, process and actor, and show them in the Noesis application.
- Fixtures and golden files for all of the above in the scanner's test suite.

## The example application

Changes made to `ecommerce-dotnet` for the prototype, to be reviewed as
changes to the example:

- `Startup/Program.cs` registers the wholesale ordering handlers and their
  domain services and maps five `/wholesale/orders` endpoints. The endpoints
  sit in `Program.cs`; they may belong in the adapters project as in-adapters.
- `Startup/Startup.csproj` grants `InternalsVisibleTo` to `Sales.Specs`.
- `Sales.Domain/Pricing/Offer.cs`: `Equals` compared two new arrays by
  reference, so `ConfirmOfferHandler` refused every offer. It now compares the
  quotes. Found by the process scenario.
- `Order.Factory` has no production implementation, so the application starts
  only with the test fake.
- `AllowPriceChangesIfTotalPriceIsLower` appears to fail on the first
  confirmation of prices (an aggregate over no quotes). Not verified, not
  covered by a spec.
- `examples/README.md` still describes five projects and no tests, and the
  stored system models predate these changes.
- File names `V9_Rules.cs` and `V10_Process.cs` are left from the syntax
  study; rename them after what they specify.
