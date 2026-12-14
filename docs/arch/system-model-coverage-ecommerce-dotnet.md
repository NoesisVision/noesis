# System model coverage: C# scanner and the ecommerce-dotnet example

Status as of 2026-12-14, on top of `7d3acbea`, with phase 4 of
`examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md`: the
builder maps the specs of the BDD toolkit to rules, scenarios, manual
processes and actors, every overload is a behavior of its own, and a
behavior that returns its use case takes the use case's input and output.
`examples/ecommerce-dotnet` is as in the commit that brings this text
(`NoesisVision.Annotations` 0.2.3). The scanner tasks S1 to S9 and the
example tasks E1 to E3 and E5 are done; E4 is withdrawn (see
[Tasks](#tasks)). The text below the result table was written on
2026-12-10, before the application services became static classes of use
cases; where it names handler classes, read the two ordering services.

This document lists every concept of the system model (elements, relations
and their properties). For each one it states whether the C# scanner builds
it and whether the `examples/ecommerce-dotnet` code contains it. Then it
gives the rules the scanner applies, the tasks, the decisions taken and the
points still open.

## Method

The findings come from reading the code and from running the real pipeline
on the example:

1. The C# parser (`code-parsers/dotnet`, Roslyn 5.12.0), built from this
   checkout (`dotnet build src/Noesis.Parser.Cli -c Release`), parsed
   `examples/ecommerce-dotnet`, which holds `MyCommerce.slnx`, into a
   temporary directory. It reported no diagnostic for any of the five
   projects.
2. `normalizeCode` added the `HOLDS` edges (198) and the platform types. It
   writes no `EXPOSES_STATE` edge for C#.
3. `readMetadata` turned the Noesis attributes into metadata, with the
   `NoesisVision.Annotations` 0.2.3 vocabulary.
4. `SystemModelBuilder` built the system model, with the namespace settings
   in the example's `.noesis/settings.json`: the `MyCompany.ECommerce`
   namespace prefix is skipped and `*.TechnicalStuff.*` is excluded.
5. `SystemModel.parse` validated the result.

These are the stages of `Scanner.scan()`
(`server/backend/src/app/scanners/scanner.ts`). To reproduce in the app,
install `noesis-parse-csharp` from this checkout (see `examples/README.md`),
run `bun run dev:ecommerce-dotnet` and press Scan.

The parser lists the projects in this scan order:
NoesisVision.TechToolkit, TechnicalStuff, NoesisVision.BddToolkit,
Sales.Domain, Sales.Application, Sales.Adapters, Startup, Sales.Specs. The
two toolkits and Sales.Specs add no module, block or behavior: they carry
no building-block attribute. Sales.Specs adds the rules, scenarios, manual
processes and actors.

Result, beside the scan of 2026-12-09 at `9ba86491`, before the tasks:

| Count                  | Before (`9ba86491`) | 2026-12-10 | Now (`7d3acbea`) |
| ---------------------- | ------------------- | ---------- | ---------------- |
| Modules                | 20                  | 20         | 20               |
| Building blocks        | 97                  | 110        | 103              |
| Behaviors              | 87                  | 90         | 96               |
| Rules                  | 0                   | 0          | 3                |
| Scenarios              | 0                   | 0          | 9                |
| Manual processes       | 0                   | 0          | 2                |
| Actors                 | 0                   | 0          | 2                |
| Layers                 | 0                   | 3          | 3                |
| Libraries              | 0                   | 0          | 0                |
| Deployable units       | 0                   | 1          | 1                |
| Relations              | 545                 | 773        | 816              |
| Parser compiler errors | 57                  | 0          | 0                |
| Warning diagnostics    | 0                   | 0          | 0                |
| Info diagnostics       | 0                   | 0          | 0                |
| Debug diagnostics      | 29                  | 3          | 3                |

The stored model of this scan is
`examples/ecommerce-dotnet/.noesis/graph/system-models/2026-12-14_20-28_7d3acbea.json`.
Fewer blocks than on 2026-12-10: the nine handler classes became the two
static services `WholesaleOrderingService` and `OnlineOrderingService`, and
`Order Data` went into `Order`'s properties. More behaviors: the
overloads of 10 methods (`Order.ConfirmPrices`, `CalculatePrices.For`, the
`ApplyOn` of the discounts and conditions, …) give 21 behaviors, one each,
where they gave 10.

The three debug diagnostics of the builder:

- `A:TechnicalStuff: library with no building block; not written`
- `F:MyCompany.ECommerce.Sales.Pricing.Offer._items: its type is a collection of key-value pairs (T:System.Collections.Immutable.ImmutableDictionary`2), which the system model cannot express; left out`
- `F:MyCompany.ECommerce.Sales.Pricing.PriceLists.BasePrices._prices: its type is a collection of key-value pairs (T:System.Collections.Immutable.ImmutableDictionary`2), which the system model cannot express; left out`

`dotnet build Startup/Startup.csproj` builds the whole example with no error
and no warning.

Sources read:

- Schema: `server/backend/src/app/system-model/system-model.ts`,
  `server/backend/src/app/element-id.ts`
- Pipeline: `server/backend/src/app/scanners/scanner.ts`,
  `code-normalizer/`, `metadata-reader/` (`noesis-dotnet-vocabulary.ts`),
  `system-model-builder/`
- Design: `docs/arch/system-model-builder.md`, with the rules in
  `docs/plans/code-model-to-system-model.md`
- Annotation package: `NoesisVision.Annotations` 0.2.3, including the
  `AttributeUsage` of each attribute

## Elements

| Element              | C# scanner                                                                                                                                                                                                                                                                                                                                                                                                                  | In example code                                                                                                                                                                                                        | Scan result         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| module               | Yes. Built from the namespace of each building block, and every parent namespace, after the namespace settings are applied. A namespace with no block makes no module.                                                                                                                                                                                                                                                      | Yes                                                                                                                                                                                                                    | 20                  |
| building_block       | Yes. A class, struct, interface or enum with a building-block attribute from `NoesisVision.Annotations.Logical`, unless `[ExcludeFromScan]` reaches it. A delegate is never a block (see [Delegates](#delegates)). A C# 15 `union` declaration reaches the builder as a struct, a `[Union]` class as a class; the builder does not read the `csharp.union` flag. If a type has two block attributes, the first wins (info). | Yes, 108 annotated types                                                                                                                                                                                               | 103                 |
| behavior             | Yes. Public methods of a block that are not readers of a member or technical members (`Equals`, `ToString`, …), and any method of a block marked `[Behavior]`; not an excluded method. Each overload is a behavior of its own, named with the simple names of its parameter types (D21). A public static method of an application service that returns a delegate takes the delegate's input and output (D17).              | Yes, `[Behavior("…")]` on the use-case methods of the two ordering services and on the two `Handle` overloads of `OrderPlacedHandler`                                                                                  | 96                  |
| actor                | Yes, from a field `Bdd.Actor()` of a spec (R12.6).                                                                                                                                                                                                                                                                                                                                                                          | Yes, 2 in Sales.Specs                                                                                                                                                                                                  | 2                   |
| rule                 | Yes, from a field `Bdd.Rule(kind).For(behavior)` of a spec (R12.4).                                                                                                                                                                                                                                                                                                                                                         | Yes, 3 in Sales.Specs                                                                                                                                                                                                  | 3                   |
| scenario             | Yes, from a test method that returns a scenario (R12.7).                                                                                                                                                                                                                                                                                                                                                                    | Yes, 9 in Sales.Specs                                                                                                                                                                                                  | 9                   |
| manual_process       | Yes, from a field `Bdd.ManualProcess()` of a spec (R12.5).                                                                                                                                                                                                                                                                                                                                                                  | Yes, 2 in Sales.Specs                                                                                                                                                                                                  | 2                   |
| deployable_unit      | Yes. A project with `[assembly: DeployableUnit]`, see [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                                                                                                                                                                    | Yes. `Startup` is the only executable project (`executable=true`) and has `[assembly: DeployableUnit("Main Monolith")]`.                                                                                               | 1 (`Main Monolith`) |
| library              | Yes. A project with `[assembly: Library]` that declares a block, see [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                                                                                                                                                     | 4 class-library projects: Sales.Domain, Sales.Application, Sales.Adapters, TechnicalStuff. Only TechnicalStuff has `[assembly: Library]`, and the namespace settings exclude all its namespaces, so it holds no block. | 0                   |
| layer                | Yes, see [Layers](#layers).                                                                                                                                                                                                                                                                                                                                                                                                 | Yes. `[assembly: Layer("Domain")]`, `[assembly: Layer("Application")]` and `[assembly: Layer("Adapters")]` on the three Sales projects, and a direct `[Layer("Application")]` on `AllOrderDetails` in Sales.Domain.    | 3                   |
| deployment_container | No. `scanner.ts` always sets `[]`.                                                                                                                                                                                                                                                                                                                                                                                          | No infrastructure-as-code files                                                                                                                                                                                        | 0                   |

Startup has no building block, so it makes no module. The adapters share
the modules of their ports, for example `module|Sales.Clients` holds
`ClientRepository` and `SqlClientRepository`, and `module|Sales` holds
`OrderEventsOutbox` and `SqlOrderEventsOutbox`.

## Element properties

### id and name

- Set for every scanned element.
- A building block can take its name from the attribute's `name` argument.
  The example never does this.
- A behavior can take its name from the `[Behavior]` attribute's `name`
  argument, also through a method it overrides or implements. The example
  does this for the 8 use cases of the two ordering services, for example
  `OnlineOrdering.OnlineOrderingService.Place online order`, and for two
  `Handle` overloads. A name that is not a valid element name gives way to
  the method name (info diagnostic).
- Each overload is a behavior of its own (R9.3). Unannotated, it is named
  by its method and the simple names of its parameter types:
  `Orders.Order.ConfirmPrices(Offer, PriceChangesPolicy)` and
  `Orders.Order.ConfirmPrices(Offer, PriceChangesPolicy, DateTime)`. The
  two annotated `Handle` overloads of `OrderPlacedHandler` keep their
  annotations' names, `Fulfill online order` and `Fulfill wholesale order`.
  The third overload, `Handle(Message)`, carries `[ExcludeFromScan]` and is
  no behavior.
- A rule, scenario, manual process or actor is named by its field or test
  method as a sentence, or by the name the spec gives (R12.3):
  `rule|Sales.Orders.Prices of placed order are final`,
  `actor|Sales representative`.
- A nested type's name joins the outer and inner type names with a space,
  for example `Order Factory`, `Order Item`, `Order Repository`, the union
  `Order PriceAgreement` and its case record `Order FinalAgreement`.
- Six pairs of blocks share a name in different modules: `PlaceOrderHandler`,
  `PlaceOrder`, `OrderPlaced`, `OrderDetailsFinder`,
  `SqlOrderDetailsFinder` and `QuoteDto`, each once in
  `Sales.OnlineOrdering` and once in `Sales.WholesaleOrdering`. Their ids
  differ.
- A layer is named by its annotation. A library or a deployable unit is
  named by its annotation, else by the assembly name. The unit of the
  example is `deployable_unit|Main Monolith`.

### definition

Elements have a `definition`; rules and scenarios have a `description`
and no `definition`.

- Building blocks and behaviors take it from `[Definition(markdownText)]`
  or, if they have none, from an XML doc comment, of its own method.
- Modules, layers, libraries and deployable units always get `null`.
- In the example only `Order` has `[Definition]`. No file has `///`
  comments.

### source (path, startLine, endLine)

- Set for every scanned element. Every module, block and behavior has an
  `endLine`.
- A partial class takes the location of its first part. `Order` points to
  `Order.Data.cs`, not `Order.cs`.
- A module takes the location of the first namespace declaration that maps
  to it. `module|Sales` points to `Sales/Sales.Domain/Clients/ClientId.cs`.
- A behavior takes the location of its method.
- A rule, manual process or actor points at its field, a scenario at its
  test method, in `Sales/Sales.Specs`.
- A layer points at the first annotation that names it and takes effect, in
  scan order. An assembly annotation gives the project directory with no
  lines. The three layers of the example come from assembly annotations
  alone: `layer|Domain` points to `Sales/Sales.Domain`, `layer|Application`
  to `Sales/Sales.Application` and `layer|Adapters` to
  `Sales/Sales.Adapters`. A direct annotation naming the same layer in a
  project scanned earlier would be its source instead (Q4).
- A library or a deployable unit points at its project directory, with no
  lines. The unit of the example points to `Startup`.

### building_block.type

All attributes are in `NoesisVision.Annotations.Logical`.

| Kind                | C# attribute         | In example                                                                                                                                                  |
| ------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aggregate           | `Aggregate`          | Yes, 1 (`Order`)                                                                                                                                            |
| entity              | `Entity`             | Yes, 3 (`OrderHeader`, `OrderNote`, `Order Item`)                                                                                                           |
| value_object        | `ValueObject`        | Yes, 34, including the enums `ClientStatus`, `Currency`, `AmountUnit`, `SalesChannel`, the 3 unions, their 7 case records, the read model `AllOrderDetails` |
| domain_service      | `DomainService`      | Yes, 12                                                                                                                                                     |
| repository          | `Repository`         | Yes, 6                                                                                                                                                      |
| factory             | `Factory`            | Yes, 3 (`Order Factory`, `PriceChangesPolicies`, `OfferModifiers`)                                                                                          |
| gateway             | `Gateway`            | Yes, 4 (`ExchangeRateProvider`, `PaymentsModule`, `ProductsDeliveryModule`, `RiskManagementIntegration`)                                                    |
| provider            | `Provider`           | Yes, 1 (`Clock`)                                                                                                                                            |
| publisher           | `Publisher`          | Yes, 1 (`OrderEventsOutbox`)                                                                                                                                |
| application_service | `ApplicationService` | Yes, 3 (`WholesaleOrderingService`, `OnlineOrderingService`, `OrderPlacedHandler`)                                                                          |
| command             | `Command`            | Yes, 7                                                                                                                                                      |
| query               | `Query`              | Yes, 2 (`GetOffer`, `GetQuickQuote`)                                                                                                                        |
| event               | `Event`              | Yes, 10, the interface `OrderEvent` among them, and `CartPriced`, `OfferCalculated` and `QuickQuoteCalculated`, which were value objects before (E2)        |
| out_adapter         | `OutAdapter`         | Yes, 12 (every class in Sales.Adapters)                                                                                                                     |
| in_adapter          | `InAdapter`          | No                                                                                                                                                          |
| technical_service   | `TechnicalService`   | No                                                                                                                                                          |
| dto                 | `Dto`                | Yes, 4 (`OnlineOrdering.QuoteDto`, `WholesaleOrdering.QuoteDto`, `CartItemDto`, `OnlineOrdering.OrderDetails`), all in Sales.Application                    |

A `dto` is a data transfer object: it carries data between processes or
layers and has no behaviour of its own. The .NET vocabulary reads it from
`NoesisVision.Annotations.Logical.DtoAttribute` (classes, structs and
interfaces), which the package has since 0.2.3. A dto is a data block: what
holds one has it as state. In the example the four dtos are the state of
commands and events (`PlaceOrder.Quotes`, `PriceCart.CartItems`,
`CartPriced.Quotes`, …; 7 relations) and the output of 2 behaviors. The C#
fixture has a class, a record struct and an interface marked `[Dto]`
(`CSharpSyntax/Projection/Blocks`), read by the parser's tests, the
server's unit test over the golden model and its e2e test over a real
parse. The Java annotation library has no such annotation, so the Java
vocabulary is unchanged and a Java scan builds no `dto`.

`IsNotSourceOfTruth` is no building block kind: it marks state (see
[State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth)). In the
example it is on the value object `AllOrderDetails`, on the dto
`OnlineOrdering.OrderDetails`, and on the property
`WholesaleOrdering.OrderPlaced.ClientId`.

### Other element properties

`rule.kind` is the kind the spec states (`Bdd.Rule(RuleKind.Validation)`);
all three rules of the example are validations. `scenario.steps` are the
steps of the test in reading order, an `And` with the kind of its stage;
`scenario.examples` are the `[InlineData]` rows of a theory (one scenario
of the example, 2 rows). A rule and a scenario have `description: null`.
The `ArtifactName` of a deployable unit or a
library comes from the annotation, else from the assembly name.

## Relations

| Relation                            | C# scanner                                                                                                                                                                                                                                                                                                                                                                | In example code                                                                                    | Scan result |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------- |
| module_contains_module              | Yes                                                                                                                                                                                                                                                                                                                                                                       | Yes                                                                                                | 19          |
| module_contains_block               | Yes                                                                                                                                                                                                                                                                                                                                                                       | Yes                                                                                                | 103         |
| extends                             | Yes. `EXTENDS` and `IMPLEMENTS` edges where both ends are blocks.                                                                                                                                                                                                                                                                                                         | Yes, including the 12 adapters implementing their ports and the 6 events implementing `OrderEvent` | 29          |
| has_state                           | Yes, from blocks of any kind, from the `HOLDS` edges: what a block holds that is typed by a data block or a primitive, in a field, a property or a captured primary-constructor parameter of any visibility, static or not; not generated, constant, event, indexer or enum members, and one per name. See [State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth). | Yes                                                                                                | 131         |
| exposes                             | Yes                                                                                                                                                                                                                                                                                                                                                                       | Yes                                                                                                | 96          |
| has_input                           | Yes, from the behavior's own method, or from the delegate it returns (R9.15).                                                                                                                                                                                                                                                                                             | Yes                                                                                                | 119         |
| has_output                          | Yes, from the behavior's own method, or from the delegate it returns (R9.15). `Task<T>` is unwrapped; `void` and `Task` give no output.                                                                                                                                                                                                                                   | Yes                                                                                                | 80          |
| behavior_invokes_behavior           | Yes. Follows calls through methods that are not behaviors, excluded ones too, but not through constructors. A delegate call gives none.                                                                                                                                                                                                                                   | Yes                                                                                                | 90          |
| unit_contains_module                | Yes. See [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                                                                                                                                                               | Yes (Startup references all projects)                                                              | 20          |
| library_contains_block              | Yes. See [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                                                                                                                                                               | No. The one library holds no block.                                                                | 0           |
| layer_contains_block                | Yes. See [Layers](#layers).                                                                                                                                                                                                                                                                                                                                               | Yes                                                                                                | 103         |
| manual_process_invokes_behavior     | Yes, from a step of a process scenario, once for a pair (R12.8).                                                                                                                                                                                                                                                                                                          | Yes                                                                                                | 7           |
| actor_invokes_behavior              | Yes, from a step of a process scenario with an actor, once for a pair (R12.8).                                                                                                                                                                                                                                                                                            | Yes                                                                                                | 7           |
| behavior_governs_rule               | Yes, from the behavior of a rule (R12.4).                                                                                                                                                                                                                                                                                                                                 | Yes                                                                                                | 3           |
| process_governs_rule                | No                                                                                                                                                                                                                                                                                                                                                                        | No                                                                                                 | 0           |
| scenario_illustrates_rule           | Yes (R12.7).                                                                                                                                                                                                                                                                                                                                                              | Yes                                                                                                | 5           |
| scenario_illustrates_manual_process | Yes (R12.7).                                                                                                                                                                                                                                                                                                                                                              | Yes                                                                                                | 4           |
| container_contains_unit             | No                                                                                                                                                                                                                                                                                                                                                                        | No                                                                                                 | 0           |

## Relation properties

| Property      | Relations                        | Supported values                                  | In the example scan          |
| ------------- | -------------------------------- | ------------------------------------------------- | ---------------------------- |
| name          | has_state, has_input, has_output | has_output is always `result`                     | Yes                          |
| cardinality   | has_state                        | `1`, `0..1`, `*`                                  | `1` ×116, `0..1` ×3, `*` ×14 |
| cardinality   | has_input                        | `1`, `0..1` (nullable or optional parameter), `*` | `1` ×92, `0..1` ×1, `*` ×11  |
| cardinality   | has_output                       | `1`, `0..1`, `*`                                  | `1` ×73 only                 |
| sourceOfTruth | has_state                        | `true` (default), `false`                         | `true` ×127, `false` ×8      |
| position      | has_input                        | from 1                                            | Yes                          |
| order         | behavior_invokes_behavior        | from 1                                            | Yes                          |

The 8 pieces of state with `sourceOfTruth: false` are the 7 of
`AllOrderDetails` (the type carries the mark) and
`WholesaleOrdering.OrderPlaced.ClientId` (the property carries it).
`OnlineOrdering.OrderDetails` carries the mark too and has no member yet.

Slot types (`TypeId`): a building block or a primitive. The code normalizer
writes the platform types (`dotnet-types.ts`); the type resolver reads them.

| Primitive | In the example scan                                                             |
| --------- | ------------------------------------------------------------------------------- |
| string    | Yes                                                                             |
| integer   | Yes                                                                             |
| decimal   | Yes                                                                             |
| boolean   | Yes                                                                             |
| datetime  | Yes                                                                             |
| uuid      | Yes                                                                             |
| date      | No. No `DateOnly` or NodaTime dates in the code.                                |
| duration  | Yes, since Q28: the private `TimeSpan` field of `ConfirmOfferHandler` is state. |

Sources and targets of slot relations:

- has_state: from value_object 55, event 25, command 17, entity 13, dto
  11, query 7, aggregate 3, and from blocks that do work 2
  (application_service and domain_service, 1 each); to value_object 50, dto
  7, entity 3, primitives 73
- has_input: value_object 77, command 6, entity 4, event 4, domain_service
  3, aggregate 2, query 2, primitives 6
- has_output: value_object 37, event 8, domain_service 7, aggregate 6,
  entity 3, dto 2, boolean 8, datetime 2

The 2 pieces of state of blocks that do work:
`ClientLevelDiscounts._baseDiscount` (a `PercentageDiscount`) and
`ConfirmOfferHandler._offerExpirationTime`.

## Defects found

The defects of the scan of 2026-12-09, and what became of each.

1. **The parser did not support C# 15 `union`.** Fixed by S1. The parser's
   Roslyn 5.0.0 did not know the `union` keyword: it reported 57 compiler
   errors in Sales.Domain, read the two unions nested in `Order` as methods
   and dropped `Discount`. With Roslyn 5.12.0 the three unions
   (`Order PriceAgreement`, `Order PriceConfirmation`,
   `Pricing.Discounts.Discount`) are value objects, their 7 case records
   are named after `Order` where they are nested in it, `Order` has its own
   behaviors only (`Add`, `ConfirmPrices`, `Place`, `RestoreFrom`), the
   unions have theirs (`CanChangePrice`, `IsValidOn`, `AgreementFor`,
   `ApplyOn`), and the slots typed by a union are back: the state
   `Order Item.PriceAgreement`, `OrderItemDetails.PriceAgreement` and
   `ProductDiscount.Discount`, and the input `confirmation` of
   `Order Item.ConfirmPrice`.
2. **A delegate with a building-block attribute was dropped with no
   diagnostic.** Fixed: it is still dropped, now with an info diagnostic
   (see [Delegates](#delegates)). The example has no such delegate.
3. **`[ExcludeFromScan]` was not read.** Fixed by S2.
   `OrderPlacedHandler.Handle(Message)` is no behavior now.
4. **Slots whose type is not a block are lost.** By design; none is left
   after S1, S8 and E1 to E3. `Order.Data` is a value object, so
   `Order.RestoreFrom(Order.Data)` has its input and `Order._data` is state;
   `OrderEvent` is an event, so `OrderEventsOutbox.Add` and
   `SqlOrderEventsOutbox.Add` have theirs. Both are interfaces, which the
   package allows since 0.2.2. What the scan still reports are two private
   dictionaries, `Offer._items` and `BasePrices._prices`: the model has no
   word for key-value pairs.
5. **has_state did not filter by block kind.** Fixed by S4, which gave state
   to data blocks only; the rule since (Q28) lets the target decide. A
   property of a block that does work is state by that rule, so `Clock.Now`
   is a method in the example: a behavior the handlers invoke.

## Annotations in the example and who reads them

| Annotation                                    | Where                                                                                      | System model concept                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------- |
| `[assembly: Layer("…")]`                      | `SalesDeepModelLayerInfo.cs`, `SalesProcessModelLayerInfo.cs`, `SalesAdaptersLayerInfo.cs` | layer, layer_contains_block                  |
| `[assembly: Library]`                         | `TechnicalStuffLibraryInfo.cs`                                                             | library; not written here, it holds no block |
| `[assembly: DeployableUnit("Main Monolith")]` | `Startup/StartupInfo.cs`                                                                   | deployable_unit, unit_contains_module        |
| `[IsNotSourceOfTruth]`                        | `AllOrderDetails`, `OnlineOrdering.OrderDetails`, `WholesaleOrdering.OrderPlaced.ClientId` | `sourceOfTruth` of has_state                 |
| `[ExcludeFromScan]`                           | `OrderPlacedHandler.Handle(Message)`                                                       | The method is no behavior                    |
| `[ConnectsTo("…")]`                           | 11 of the 12 adapters (`SalesDB`, `Payments`, `Forex`, …)                                  | None; no stage reads it                      |
| `[Tag(Tag.CoreConcept)]`                      | `Order`                                                                                    | None; no stage reads it                      |

## Rules

These rules are implemented. `docs/plans/code-model-to-system-model.md`
states them in full, with their diagnostics; the rule numbers below are its
numbers. The decisions behind them are listed in [Decisions](#decisions).

### Data blocks and blocks that do work

One rule below splits the building block kinds in two (R5.9): what a block
holds is its state when it is a data block or a primitive; one that is a
block that does work gives no relation. The split says nothing of the
holder: a block of either purpose has state. The split
is `BUILDING_BLOCK_PURPOSES`, a map beside `BuildingBlockKind` in
`system-model.ts` that has to name every kind; the builders ask it through
`BlockKinds`.

- **Data blocks** hold data: `aggregate`, `entity`, `value_object`,
  `command`, `event`, `query`, `dto`.
- **Blocks that do work**: `domain_service`, `application_service`,
  `repository`, `factory`, `gateway`, `provider`, `publisher`,
  `in_adapter`, `out_adapter`, `technical_service`.

### Layers

A layer is attached to building blocks, not to modules (R13). Each building
block is in at most one layer, found in this order of priority:

1. **Direct.** A `[Layer("…")]` (without `ApplyOnNamespace`) on the block's
   own type or, if it has none, on the nearest enclosing type that has one
   (Q3). A base type gives none.
2. **Namespace.** A `[Layer("…", ApplyOnNamespace = true)]` on a top-level
   type names the layer of that type's namespace and of the namespaces below
   it; the nearest namespace up the tree wins (Q1). On a nested type the
   annotation is ignored whole, with a warning diagnostic (Q20): it names a
   layer neither for a namespace nor for the nested type. It reaches the blocks of the
   project that declares the type only: each of two projects may name its
   own layer for a namespace both declare. The type that carries the
   annotation declares the namespace layer, not a direct one. C# cannot put
   an attribute on a namespace, so this flag is how the package marks one.
3. **Assembly.** A `[assembly: Layer("…")]` in the project that holds the
   block.

The first level that has a layer wins: direct, else namespace, else
assembly. Conflicts and invalid names:

- Two types that name different layers for one namespace in one project:
  the first in scan order wins and the other is ignored, with an info
  diagnostic (Q2). The same layer named twice is no conflict.
- Of several `Layer` attributes on one type or one assembly, the first that
  names a layer is taken.
- A name that is empty, blank or no element name (padded, or with `.` or
  `|`) counts as absent, with an info diagnostic for one that is no element
  name; the next level is then looked at.
- A namespace layer named by a type in the global namespace reaches no
  block and is ignored, with an info diagnostic.
- An excluded type or project names no layer.

A layer is identified by its name: one `layer` element per name, whatever
the number of projects or namespaces that name it (Q4). A layer that
reaches no block is not written. Its source is the first annotation that
names it and takes effect, in scan order: projects as the manifest lists
them, in each the assembly annotation before the types. An annotation takes
effect when its name is valid, it is not a namespace layer of the global
namespace, and it does not lose a namespace conflict; it
need not reach a block itself. An assembly annotation is sourced at the
project directory, with no lines: the `rootDirectory` the parser wrote, `.`
for the repository root, and the unknown path `''` when the parser gave
none. Nothing is guessed from the files of the blocks.

Each block in a layer gets a `layer_contains_block` relation from the
layer. A block that no level reaches is in no layer.

In the example every block is in a layer: Domain 61, Application 37,
Adapters 12. Every one of them takes the assembly layer of its project: the
example has no direct and no namespace layer.

`LayerAttribute` 0.2.3 is valid on assemblies, modules, classes, structs,
enums, interfaces and delegates, and has the properties `Name` and
`ApplyOnNamespace`.

### State and IsNotSourceOfTruth

- A block of any kind has state (R5.9, Q10, Q28): what it holds that is
  typed by a data block or a primitive. It is read from what the block
  holds (see [What a block holds](#what-a-block-holds)); the type of a
  member decides whether it is state. In the
  example, `ConfirmOfferHandler._offerExpirationTime`, a private `TimeSpan`,
  is state of the handler.
- A state member is a field, a property or a captured primary-constructor
  parameter, of any visibility (R5.1). A static member counts exactly like
  an instance one (Q17): a well-known instance of the block itself is
  state. A constant and an enum member do not count, nor a generated or an
  excluded member, nor a member of a base type.
- A property and what it exposes are one piece of state, named after the
  property, by the fold described under
  [What a block holds](#what-a-block-holds) (Q19).
- Its type must resolve to a primitive or a data block, through the
  platform's collection and wrapper types only (Q18). A member typed by a
  block that does work gives no relation and no diagnostic (D23). A
  member whose type resolves to nothing makes no relation; a data block is
  told so at debug level, a block that does work is not.
- `HasStateRelation` has the property `sourceOfTruth: boolean`, `true` by
  default (R5.10, Q5), so a model saved without it still parses. It is
  `false` when the property or field carries `[IsNotSourceOfTruth]`, and
  for every has_state of a block whose type carries it (Q6), whatever the
  kind of the block. The mark is
  never inherited from a base type. `[field: IsNotSourceOfTruth]` on an
  auto-property is not read.
- A design document does not carry `sourceOfTruth` (R5.11). The frontend
  overlay of a design keeps the model's value on a state the design
  modifies and sets `true` on a state it adds.
- `IsNotSourceOfTruth` is no building block kind and makes no element.
  `IsNotSourceOfTruthAttribute` 0.2.3 is valid on classes, structs,
  properties and fields.

#### What a block holds

What a block holds is read once, from the `HOLDS` edges (R15), and its
state is read from it. A member typed by a block that does work gives no
relation and no diagnostic: D23 of
`examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md` removed the
`has_collaborator` relation it gave before.

- The member can be a field, a property or a captured primary-constructor
  parameter, of any visibility, static or not. The property of an interface
  and an abstract property count. Members of a base type do not.
- A primary-constructor parameter counts only when the compiler captures
  it. A parameter that only initializes a field or a property counts once,
  through that member (Q9). A captured parameter that also initializes a
  field gives two members: the compiler keeps both. The parser writes a
  primary constructor as a constructor method with
  `languageSpecific: { "csharp.primaryConstructor": true }` and marks each
  parameter the compiler captures with `csharp.captured`. The code
  normalizer writes a `HOLDS` edge for each of them, and for each field and
  property.
- Its type resolves through the platform's collection and wrapper types
  only (`List<T>`, `Lazy<T>`, `Func<T>`, …; Q18). A generic type of the code
  that names a block does not hold one: `IValidator<PlaceOrder>` gives a
  handler no state. Only inputs and outputs keep the wider look through any
  generic type with one resolving argument.
- A property and what it exposes are one member, named after the property
  (Q19): a field and a property of the same type whose names are equal up
  to convention (`_orders`, `Orders`), whatever their staticness; a field
  that a property of the same type and the same staticness reads off its
  own object or type; a captured parameter and a property of the same type
  and the same name up to convention. Two types are the same when they
  differ only in nullability and in which collection or wrapper of the
  platform holds the type, and hold as many of it: `List<Line> _lines` and
  `IReadOnlyList<Line> Lines` are one member, while `List<Line> _lines` and
  `Line Last` stay two. Only a property that can back a
  value folds: not a generated one, one with a custom event (`add` and
  `remove`) or an indexer.
- One member per name; of two members of one name the first in the code is
  kept. `name` is the member name, the parameter's for a captured
  parameter.
- An excluded field, property or captured parameter is no member. A field
  folded into an excluded property disappears with it.
- Known limit: the code model cannot tell a property that has storage of
  its own. A property that only reads a field of its type in its
  initializer therefore folds that field, although the type keeps two
  values (see [Open points](#open-points)).

### Delegates

A delegate is never a building block and never has a behavior, whatever
annotation it carries (R4.1).

- A delegate with a building-block attribute is dropped, with an info
  diagnostic: `<type> is a delegate, which is no building block; dropped`.
  The package allows `InAdapter` on a delegate, so the compiler accepts
  it.
- `[Behavior]` on a delegate is dropped too, with the line of a behavior
  on something that is no block:
  `<type> is marked a behavior but is no building block; dropped`. A
  delegate with both attributes gets both lines.
- An excluded delegate declares nothing, so nothing is said of it.
- A parameter, a return, a property or a field typed by a delegate is
  typed by no block: no input, no output, no state.
- A `[Layer]` on a delegate reaches no block, so it writes no layer.
- A call of a delegate value is no call of a behavior: the parser writes
  no `INVOKES` edge for it.

The parser still parses delegates, with their `delegateSignature`: the code
model is unchanged.

A behavior of an application service can return its delegate (D17,
R9.15): the 8 use cases of `WholesaleOrderingService` and
`OnlineOrderingService` return `UseCase<TInput, TOutput>` of the tech
toolkit. Each takes the use case's input, `input` at position 1, and gives
its output (`Place wholesale order` takes `PlaceOrder` and gives
`OrderPlaced`); the method's parameters, the dependencies of the use case,
give no relation. The calls in the returned lambda are the behavior's.

### Specs

The specs in `Sales/Sales.Specs` give, by R12.1 to R12.8, what section 3.4
of the BDD toolkit's guide expects:

- 3 rules: `Sales.Orders.Prices of placed order are final` and
  `Sales.Orders.Offer must match the order`, governed by
  `Order.ConfirmPrices(Offer, PriceChangesPolicy)`, and
  `Sales.WholesaleOrdering.Order is placed only with confirmed prices`,
  governed by `Place wholesale order`: 3 `behavior_governs_rule`. A rule's
  module is its behavior's.
- 9 scenarios: 5 of rules (one with an examples table of 2 rows) and 2 of
  each manual process.
- 2 manual processes, `Wholesale ordering` and `Online ordering`, and 2
  actors, `Sales representative` and `Client`; the client is one actor in
  both processes.
- 7 `manual_process_invokes_behavior` (5 of wholesale ordering, 2 of
  online ordering) and 7 `actor_invokes_behavior` (the sales
  representative invokes 2 behaviors, the client 5).

The builder reports nothing about them: every behavior the specs name is a
behavior of the scan, and every rule has a scenario.

### Libraries and deployable units

Both come from assembly annotations, through one shared step
(`artifactElementsOf`, R14).

- A project with `[assembly: Library]` is a library (Q12). Its
  `library_contains_block` relations name the blocks declared in that
  project. A library that holds no block is not written, with a debug
  diagnostic. In the example, TechnicalStuff is the only project with the
  attribute, and the namespace settings exclude all its namespaces, so the
  scan writes no library.
- A project with `[assembly: DeployableUnit]` is a deployable unit (Q12).
  In the example that is Startup.
- A project without the attribute is neither, whether it is executable or
  not. Of two annotations of one kind on one project the first wins.
- A library or unit is named by the attribute's `Name` when given, else by
  the assembly name (Q15). A `Name` that is no artifact name (empty,
  padded, or with `|`) falls back to the assembly name, with an info
  diagnostic. Startup's unit is `Main Monolith`.
- Two projects that give one library id or one unit id: the first in scan
  order keeps it and the later is dropped, with an info diagnostic.
- A deployable unit contains the modules of the blocks in its own project
  and in every project of its transitive dependency closure, with the
  ancestors of those modules. A unit is written even when it contains no
  module (Q16). In the example, Startup references every project, so its
  unit contains all 20 modules.
- The source of a library or a unit is the project directory, with null
  lines, by the same rule as the source of an assembly layer.

### ExcludeFromScan

`[ExcludeFromScan]` drops the element it is on (R3.6 to R3.12). The
attribute is valid on every target.

- On a type it drops the type with all it declares: no block, no behavior,
  no state, no relation. A block nested in an excluded
  type is dropped too. Exclusion is not inherited from a base type.
- On a method, property or field it drops that member: no behavior, no
  state.
- With `ApplyOnNamespace = true` it drops every type of the namespace and
  of the namespaces below it, in the project that declares the marker only
  (Q20). The flag counts only on a top-level type; on a nested type the
  annotation is ignored whole, with a warning diagnostic: it excludes
  neither a namespace nor the nested type. A marker in the global namespace
  is ignored, with an info diagnostic.
- `[assembly: ExcludeFromScan]` excludes the whole project (Q21): no block
  of it, and no library, deployable unit or layer from its annotations. The
  dependency walk of a unit still passes through it. One info diagnostic
  names an excluded project and the number of blocks it marks.
- An excluded element declares nothing (Q22): no role, no layer, no
  definition, no copy mark. `CodeIndex` applies this in one place
  (`rolesOf`, `layerOf`, `definitionOf`, `isSourceOfTruth`), so no builder
  asks. `markedRolesOf` is the raw question, and `exclusionCauseOf` says
  what excludes a node.
- Calls pass through an excluded method to the behaviors its body reaches
  (Q23). An excluded method that implements a behavior of an interface
  still stands for it: the calls in its body surface on the interface
  behavior.
- On a parameter of a behavior it drops that `has_input`; the other inputs
  keep their positions. `[return: ExcludeFromScan]` drops the `has_output`.
  A positional record property is excluded
  through its primary-constructor parameter.
- A dropped block is reported at info, with what excludes it: its own
  mark, the type it is in, or the type that excludes its namespace.

## Tasks

### Scanner

| Id  | Task                                                                                                                                                                                                  | Fixes                | Status                                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| S1  | Move the parser to a Roslyn version that knows `union`. Check the code model of a union and of its case records, and add a union to the C# scanner fixture.                                           | Defect 1             | Done. Roslyn 5.12.0; a union carries `csharp.union`.                                                               |
| S2  | `ExcludeFromScan` as in [ExcludeFromScan](#excludefromscan).                                                                                                                                          | Defect 3             | Done                                                                                                               |
| S3  | Layers as in [Layers](#layers): `layers` and `layer_contains_block`.                                                                                                                                  | Layer gap            | Done                                                                                                               |
| S4  | State as in [State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth): first from data blocks only, now from any block (Q28), and `sourceOfTruth` on `HasStateRelation`.                          | Defect 5             | Done                                                                                                               |
| S5  | has_collaborator as in [What a block holds](#what-a-block-holds): the parser marks captured primary-constructor parameters, the code normalizer writes `HOLDS` edges, `memberRelationsOf` reads them. | Collaborator gap     | Done. The relation is withdrawn by D23; the `HOLDS` edges stay, for state.                                         |
| S6  | Delegates as in [Delegates](#delegates): a delegate with a block attribute is dropped with a diagnostic.                                                                                              | Defect 2             | Done. First built as a block with one behavior; dropped since (Q11).                                               |
| S7  | Libraries and deployable units as in [Libraries and deployable units](#libraries-and-deployable-units).                                                                                               | Library and unit gap | Done                                                                                                               |
| S8  | `NoesisVision.Annotations`: allow `[Event]` and `[ValueObject]` on interfaces (Q13), and release the package.                                                                                         | Needed by E2, E3     | Done: 0.2.2 is on nuget.org, with `Event` and `ValueObject` allowed on interfaces. 0.2.3 adds the `Dto` attribute. |
| S9  | Bring `docs/arch/system-model-builder.md` and `docs/plans/code-model-to-system-model.md` in line with S2 to S7.                                                                                       | —                    | Done, with `docs/arch/code-model.md` and `docs/plans/parser-compatibility.md`.                                     |

### Example

| Id  | Task                                                                                                                                                           | Fixes             | Status                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | Add `[ValueObject]` to `AllOrderDetails` and `OnlineOrdering.OrderDetails`, keeping their `[IsNotSourceOfTruth]`. Their state then has `sourceOfTruth: false`. | Defect 4, 6 slots | Done. Since 0.2.3 `OnlineOrdering.OrderDetails` is `[Dto]` instead.                                                                                                                  |
| E2  | Add `[ValueObject]` to `QuoteDto`, `CartItemDto`, `CartPriced`, `OfferCalculated`, `QuickQuoteCalculated` and `Order.Data` (Q13).                              | Defect 4, 8 slots | Done, `Order.Data` with 0.2.2 (S8). Since 0.2.3 both `QuoteDto` and `CartItemDto` are `[Dto]` instead, and `CartPriced`, `OfferCalculated` and `QuickQuoteCalculated` are `[Event]`. |
| E3  | Add `[Event]` to the interface `OrderEvent`, after S8 (Q13).                                                                                                   | Defect 4, 2 slots | Done with 0.2.2 (S8).                                                                                                                                                                |
| E4  | Add a direct `[Layer]` and a `[Layer(…, ApplyOnNamespace = true)]` somewhere in the example, so the scan shows all three levels of the layer rule.             | Test of S3        | Withdrawn. The direct `[Layer("Application")]` on `AllOrderDetails` is removed too: the example shows the assembly level alone, and the fixture covers the other two.                |
| E5  | Add `[IsNotSourceOfTruth]` to one property or field of a data block, so the scan shows the member form next to the type form of E1.                            | Test of S4        | Done: `[property: IsNotSourceOfTruth]` on `WholesaleOrdering.OrderPlaced.ClientId`.                                                                                                  |

With S8, E2 and E3 no input or output of the example is lost; two private
dictionary fields are the only members the scan reports as left out.

## Decisions

D23 of `examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md` later removed
`has_collaborator` from the system model. The rows it touches say so.

| Question | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1       | A namespace layer reaches sub-namespaces, in the project that declares it only; the nearest namespace with one wins.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q2       | Two types naming different layers for one namespace: the first in scan order wins, with an info diagnostic. Of several `Layer` attributes on one type or assembly the first that names a layer is taken.                                                                                                                                                                                                                                                                                                                                                |
| Q3       | A nested type takes the direct layer of its outer type, before the namespace layer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q4       | A layer is identified by its name across projects; its source is the first annotation that names it and takes effect, in scan order. A layer that reaches no block is not written.                                                                                                                                                                                                                                                                                                                                                                      |
| Q5       | has_state gets `sourceOfTruth: boolean`, `true` by default.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Q6       | `IsNotSourceOfTruth` on a type marks every has_state of that type. It is never inherited, and `[field: …]` is not read.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Q7, Q8   | Collaborators are the blocks that do work a block holds, whatever the member form (field, property, primary-constructor parameter) and visibility. All such kinds count, adapters and application services included. Any block can hold them. Withdrawn by D23: a member typed by a block that does work gives no relation.                                                                                                                                                                                                                             |
| Q9       | A primary-constructor parameter counts only when captured; one that initializes a member counts through the member. One that is captured and also initializes a field gives two collaborators. Since D23 this says what a block holds, for state; it gives no collaborator.                                                                                                                                                                                                                                                                             |
| Q10      | A target that is a block that does work makes a collaborator, not state. (First decided with "a block that does work has no state at all"; withdrawn by Q28.) Withdrawn by D23: such a target gives no relation.                                                                                                                                                                                                                                                                                                                                        |
| Q11      | A delegate is never a building block and has no behavior, whatever annotation it carries; one with a block attribute is dropped with an info diagnostic. (First decided the other way: a block for the kinds the package allows on a delegate.)                                                                                                                                                                                                                                                                                                         |
| Q12      | A library or deployable unit only where `[assembly: Library]` or `[assembly: DeployableUnit]` says so. A library with no block is not written.                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q13      | `AllOrderDetails`, `OnlineOrdering.OrderDetails`, the DTOs and `Order.Data` become `[ValueObject]`; `OrderEvent` becomes `[Event]`. The two interfaces carry them since the package allows the attributes on interfaces (0.2.2). With 0.2.3, which has `[Dto]`, the types of Sales.Application that only carry data are `[Dto]` (both `QuoteDto`, `CartItemDto`, `OnlineOrdering.OrderDetails`), and `CartPriced`, `OfferCalculated` and `QuickQuoteCalculated` are `[Event]`; `AllOrderDetails` and `Order.Data`, in Sales.Domain, stay value objects. |
| Q14      | Withdrawn with Q11: a delegate has no behavior. `[Behavior]` on a delegate is reported as a behavior on something that is no block.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q15      | A library or unit takes the attribute's `Name` when given, else the assembly name. An invalid `Name` falls back to the assembly name. Of two projects with one id the later is dropped.                                                                                                                                                                                                                                                                                                                                                                 |
| Q16      | A unit contains the modules of its project and of every project in its transitive dependency closure, with their ancestor modules; a unit with no module is still written.                                                                                                                                                                                                                                                                                                                                                                              |
| Q17      | A static member counts exactly like an instance one, for state and for collaborators. A constant and an enum member do not count. Collaborators are withdrawn by D23.                                                                                                                                                                                                                                                                                                                                                                                   |
| Q18      | A collaborator's type resolves only through the platform's collection and wrapper types, `System.Lazy<T>`, `System.Func<T>` and `java.util.function.Supplier<T>` among them. State resolves the same way (Q28); inputs and outputs keep the wider look-through. Collaborators are withdrawn by D23; state keeps the rule.                                                                                                                                                                                                                               |
| Q19      | A property and what it exposes (a field or captured parameter of its type and folded name, a field of its type and staticness that it reads) are one member, named after the property, for state and for a collaborator; types are the same up to nullability and the collection or wrapper of the platform. Of two members of one name the first in the code is kept. Collaborators are withdrawn by D23; state keeps the rule.                                                                                                                        |
| Q20      | An exclusion or a layer for a namespace reaches sub-namespaces, in the declaring project only. `ApplyOnNamespace` counts only on a top-level type: on a nested type the exclusion or the layer is ignored whole, with a warning diagnostic. A marker in the global namespace is ignored, with an info diagnostic.                                                                                                                                                                                                                                       |
| Q21      | `[assembly: ExcludeFromScan]` excludes the whole project: no block, library, unit or layer of it. A unit's dependency walk still passes through it.                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q22      | An excluded element declares nothing: no role, layer, definition or copy mark. The rule lives in `CodeIndex`.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Q23      | Calls pass through excluded methods. The calls in an excluded method that implements an interface behavior surface on that behavior.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q24      | An excluded parameter drops its `has_input` and the other inputs keep their positions; `[return: ExcludeFromScan]` drops the `has_output`. A positional record property is excluded through its primary-constructor parameter.                                                                                                                                                                                                                                                                                                                          |
| Q25      | The source of a library, a unit or an assembly layer is the project directory with null lines: the repository root is `.`, and a project without a root directory gives the path `''`. Nothing is guessed.                                                                                                                                                                                                                                                                                                                                              |
| Q26      | A design document does not carry `sourceOfTruth`. The frontend overlay keeps it on a state a design modifies and sets `true` on a state it adds.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Q28      | One rule decides between has_state and has_collaborator. The holder is any block; the members are what it holds (fields, properties, captured primary-constructor parameters, of any visibility, static or not); the target decides: a data block or a primitive is state, a block that does work a collaborator. `sourceOfTruth` stays on has_state. In Java every field is a member once, and a getter is one with its field. The collaborator half is withdrawn by D23: a block that does work gives no relation.                                    |
| Q27      | The `EXPOSES_STATE` and `HOLDS` edges are derived by the code normalizer. `HOLDS` gives the members of both relations; `EXPOSES_STATE` says only which method reads a member. No parser writes them and no golden model holds them, so adding them did not bump the code model schema version. Since D23 only has_state reads `HOLDS`.                                                                                                                                                                                                                  |

## Open points

- **Computed properties of blocks that do work count as state.** The code
  model cannot tell a property with storage from one that computes its
  value, so a computed property such as `DateTime Now { get; }` on a provider
  is state. Whether it should be is not decided. The example avoids it:
  `Clock.Now()` is a method.
- **Builder diagnostics reach the server log only.** The warning, info and
  debug diagnostics of a scan, the new warning of `ApplyOnNamespace` on a
  nested type among them, are written to the service log through `ScanLog`.
  They are not in the answer of a scan and not in the UI. Whether they
  should be is not decided.
- **Stored scans and fixtures predate the rules.** The committed designs in
  `examples/discounts-java` model state on blocks that do work, which the
  rule of Q28 produces again. The fixture
  `server/frontend/test/fixtures/discounts-java.system-model.json` and the
  stored example scans were written before it and before the layer rules: they hold only the state of public members and of
  fields behind getters, and the stored scan of `examples/ecommerce-dotnet`
  (`2026-12-07_17-44_4a47049c.json`, 72 blocks) has no layer or unit. No script regenerates them.
- **A property with storage of its own.** The parser does not say whether a
  property has its own storage, so the fold of a field into the property
  that reads it also fires for a property that only reads the field in its
  initializer. It needs a new fact from the parser.
- **No real-parser fixture for `[assembly: ExcludeFromScan]`.** The rule is
  covered by the builder's unit tests over a hand-made code model only; no
  project of the C# fixture solution carries the attribute.
