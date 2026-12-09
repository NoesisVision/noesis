# System model coverage: C# scanner and the ecommerce-dotnet example

Status as of 2026-12-09, `main` at `9ba86491`. `examples/ecommerce-dotnet`
is as in the working tree (`NoesisVision.Annotations` 0.2.1): the
Sales.Adapters project now has the root namespace `MyCompany.ECommerce.Sales`,
so each adapter is in the namespace of the port it implements.

This document lists every concept of the system model (elements, relations
and their properties). For each one it states whether the C# scanner builds
it and whether the `examples/ecommerce-dotnet` code contains it. Then it
gives the target rules, the tasks that remain and the decisions taken.

## Method

The findings come from reading the code and from running the real pipeline
on the example:

1. `CSharpParser` ran the C# parser (`code-parsers/dotnet`, Roslyn 5.0.0)
   from this checkout (`dotnet run --project src/Noesis.Parser.Cli`) on
   `examples/ecommerce-dotnet`, which holds `MyCommerce.slnx`.
2. `normalizeCode` added the `EXPOSES_STATE` edges and the platform types.
3. `readMetadata` turned the Noesis attributes into metadata, with the
   `NoesisVision.Annotations` 0.2.1 vocabulary.
4. `SystemModelBuilder` built the system model, with the namespace settings
   in the example's `.noesis/settings.json`: the `MyCompany.ECommerce`
   namespace prefix is skipped and `*.TechnicalStuff.*` is excluded.
5. `SystemModel.parse` validated the result.

These are the stages of `Scanner.scan()`
(`server/backend/src/app/scanners/scanner.ts`). To reproduce, install
`noesis-parse-csharp` from this checkout (see `examples/README.md`), run
`bun run dev:ecommerce-dotnet` and press Scan.

Result: 20 modules, 97 building blocks, 87 behaviors, 0 actors and 545
relations. The builder reported 29 debug diagnostics and no info
diagnostics.

`dotnet build Startup/Startup.csproj` builds the whole example with no error
and no warning. The parser alone reports compiler errors (defect 1).

Sources read:

- Schema: `server/backend/src/app/system-model/system-model.ts`,
  `server/backend/src/app/element-id.ts`
- Pipeline: `server/backend/src/app/scanners/scanner.ts`,
  `code-normalizer/`, `metadata-reader/` (`noesis-dotnet-vocabulary.ts`),
  `system-model-builder/`
- Design: `docs/arch/system-model-builder.md`
- Annotation package: `NoesisVision.Annotations` 0.2.1, including the
  `AttributeUsage` of each attribute

## Elements

| Element              | C# scanner                                                                                                                                                                                                                                               | In example code                                                                                                                                                          | Scan result                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| module               | Yes. Built from the namespace of each building block, and every parent namespace, after the namespace settings are applied. A namespace with no block makes no module.                                                                                   | Yes                                                                                                                                                                      | 20                                      |
| building_block       | Yes. A class, struct, interface or enum with a building-block attribute from `NoesisVision.Annotations.Logical`. If a type has two, the first wins (info diagnostic).                                                                                    | Yes, 100 annotated types                                                                                                                                                 | 97 (see defect 1)                       |
| behavior             | Yes. Public methods of a block that are not state readers or technical members (`Equals`, `ToString`, …), and any method of a block marked `[Behavior]`. Overloads with the same behavior name are merged; the first overload with most parameters wins. | Yes, 10 `[Behavior("…")]` on handler methods                                                                                                                             | 87, of which 6 are wrong (defects 1, 3) |
| actor                | No. The builder always returns `[]`. `NoesisVision.Annotations` 0.2.1 has no actor attribute.                                                                                                                                                            | No                                                                                                                                                                       | 0                                       |
| rule                 | No. The builder always returns `[]`. The schema expects `Rule:` in feature files.                                                                                                                                                                        | No `.feature` files                                                                                                                                                      | 0                                       |
| scenario             | No. The builder always returns `[]`.                                                                                                                                                                                                                     | No                                                                                                                                                                       | 0                                       |
| manual_process       | No. The builder always returns `[]`.                                                                                                                                                                                                                     | No. The annotation package has no process attribute.                                                                                                                     | 0                                       |
| deployable_unit      | No. `scanner.ts` always sets `[]`. The parser outputs `artifact.executable` and the artifact's attributes, but no stage reads them. Target rule: [Libraries and deployable units](#libraries-and-deployable-units).                                      | Yes. `Startup` is the only executable project (`executable=true`) and has `[assembly: DeployableUnit("Main Monolith")]`.                                                 | 0                                       |
| library              | No. `scanner.ts` always sets `[]`. Target rule: [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                       | Yes. 4 class-library projects: Sales.Domain, Sales.Application, Sales.Adapters, TechnicalStuff. Only TechnicalStuff has `[assembly: Library]`.                           | 0                                       |
| layer                | No. `scanner.ts` always sets `[]`. Target rule: [Layers](#layers).                                                                                                                                                                                       | Yes. `[assembly: Layer("Domain")]`, `[assembly: Layer("Application")]` and `[assembly: Layer("Adapters")]` on the three Sales projects. No type has a `Layer` attribute. | 0                                       |
| deployment_container | No. `scanner.ts` always sets `[]`.                                                                                                                                                                                                                       | No infrastructure-as-code files                                                                                                                                          | 0                                       |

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
  does this for all 10 handler behaviors, for example
  `OnlineOrdering.PlaceOrderHandler.Place online order`. A name that is not
  a valid element name gives way to the method name (info diagnostic).
- Because named behaviors merge by their behavior name, the three `Handle`
  overloads of `OrderPlacedHandler` give three behaviors: `Handle`,
  `Fulfill online order` and `Fulfill wholesale order`.
- A nested type's name joins the outer and inner type names with a space,
  for example `Order Factory`, `Order Item` and `Order Repository`. The case
  records of the two unions are an exception (defect 1).
- Five pairs of blocks share a name in different modules: `PlaceOrderHandler`,
  `PlaceOrder`, `OrderPlaced`, `OrderDetailsFinder` and
  `SqlOrderDetailsFinder`, each once in `Sales.OnlineOrdering` and once in
  `Sales.WholesaleOrdering`. Their ids differ.

### definition

The element property `description` is now `definition`. Rules and scenarios
keep a Gherkin `description` and have no `definition`.

- Building blocks and behaviors take it from `[Definition(markdownText)]`
  or, if they have none, from an XML doc comment. A behavior takes the first
  one found on its merged overloads.
- Modules always get `null`.
- In the example only `Order` has `[Definition]`. No file has `///`
  comments.

### source (path, startLine, endLine)

- Set for every scanned element; all have `endLine`.
- A partial class takes the location of its first part. `Order` points to
  `Order.Data.cs`, not `Order.cs`.
- A module takes the location of the first namespace declaration that maps
  to it. `module|Sales` points to `Sales/Sales.Domain/Clients/ClientId.cs`.
- A behavior takes the location of its chosen overload.

### building_block.type

All attributes are in `NoesisVision.Annotations.Logical`.

| Kind                | C# attribute         | In example                                                                                                        |
| ------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| aggregate           | `Aggregate`          | Yes, 1 (`Order`)                                                                                                  |
| entity              | `Entity`             | Yes, 3 (`OrderHeader`, `OrderNote`, `Order Item`)                                                                 |
| value_object        | `ValueObject`        | Yes, 30, including the enums `ClientStatus`, `Currency`, `AmountUnit`, `SalesChannel`; 3 more are lost (defect 1) |
| domain_service      | `DomainService`      | Yes, 12                                                                                                           |
| repository          | `Repository`         | Yes, 6                                                                                                            |
| factory             | `Factory`            | Yes, 3                                                                                                            |
| gateway             | `Gateway`            | Yes, 4 (`ExchangeRateProvider`, `PaymentsModule`, `ProductsDeliveryModule`, `RiskManagementIntegration`)          |
| provider            | `Provider`           | Yes, 1 (`Clock`)                                                                                                  |
| publisher           | `Publisher`          | Yes, 1 (`OrderEventsOutbox`)                                                                                      |
| application_service | `ApplicationService` | Yes, 9 (all handler classes in Sales.Application)                                                                 |
| command             | `Command`            | Yes, 7                                                                                                            |
| query               | `Query`              | Yes, 2 (`GetOffer`, `GetQuickQuote`)                                                                              |
| event               | `Event`              | Yes, 6                                                                                                            |
| out_adapter         | `OutAdapter`         | Yes, 12 (every class in Sales.Adapters)                                                                           |
| in_adapter          | `InAdapter`          | No                                                                                                                |
| technical_service   | `TechnicalService`   | No                                                                                                                |

`IsNotSourceOfTruth` is no building block kind: it marks state (see
[State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth)). In the example it is on the two
types `AllOrderDetails` and `OnlineOrdering.OrderDetails`, which have no
building-block attribute, so they are not blocks (see defect 4 and task E1).

### Other element properties

`rule.kind`, `scenario.steps` and the `ArtifactName` of deployable units and
libraries have no scanner support, because those elements are not scanned.

## Relations

| Relation                  | C# scanner                                                                                                                                                                                                                                      | In example code                                         | Scan result |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------- |
| module_contains_module    | Yes                                                                                                                                                                                                                                             | Yes                                                     | 19          |
| module_contains_block     | Yes                                                                                                                                                                                                                                             | Yes                                                     | 97          |
| extends                   | Yes. `EXTENDS` and `IMPLEMENTS` edges where both ends are blocks.                                                                                                                                                                               | Yes, including the 12 adapters implementing their ports | 23          |
| has_state                 | Yes. In C#: public properties and public fields, from the `EXPOSES_STATE` edges; not generated, static, constant, event, indexer or enum members, and one per name. Target rule: [State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth). | Yes                                                     | 92          |
| exposes                   | Yes                                                                                                                                                                                                                                             | Yes                                                     | 87          |
| has_input                 | Yes, from the chosen overload.                                                                                                                                                                                                                  | Yes                                                     | 93          |
| has_output                | Yes, from the chosen overload. `Task<T>` is unwrapped; `void` and `Task` give no output.                                                                                                                                                        | Yes                                                     | 61          |
| behavior_invokes_behavior | Yes. Follows calls through methods that are not behaviors, but not through constructors.                                                                                                                                                        | Yes                                                     | 73          |
| has_collaborator          | No builder. Target rule: [has_collaborator](#has_collaborator).                                                                                                                                                                                 | Yes (see below)                                         | 0           |
| unit_contains_module      | No. Target rule: [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                             | Yes (Startup references all projects)                   | 0           |
| library_contains_block    | No. Target rule: [Libraries and deployable units](#libraries-and-deployable-units).                                                                                                                                                             | Yes (through the projects)                              | 0           |
| layer_contains_block      | No. Target rule: [Layers](#layers).                                                                                                                                                                                                             | Yes (through the assembly attributes)                   | 0           |
| process_invokes_behavior  | No                                                                                                                                                                                                                                              | No                                                      | 0           |
| behavior_governs_rule     | No                                                                                                                                                                                                                                              | No                                                      | 0           |
| process_governs_rule      | No                                                                                                                                                                                                                                              | No                                                      | 0           |
| illustrates               | No                                                                                                                                                                                                                                              | No                                                      | 0           |
| performs                  | No                                                                                                                                                                                                                                              | No                                                      | 0           |
| container_contains_unit   | No                                                                                                                                                                                                                                              | No                                                      | 0           |

Collaborators in the example:

- `CalculatePrices(PriceListRepository, OfferModifiers, ExchangeRateProvider)`
- `OfferModifiers(DiscountsRepository)`
- `PriceChangesPolicies(AllowAnyPriceChanges, AllowPriceChangesIfTotalPriceIsLower, ClientRepository)`
- `Order.Factory(RiskManagementIntegration)`
- 8 of the 9 handlers, for example
  `AddToOrderHandler(Order.Repository, OrderEventsOutbox)`.
  `OrderPlacedHandler` has none.
- `SpecialOffer._fallbackModifier` (a private field typed `OfferModifier`)

The adapters have no collaborators: all their members throw
`NotImplementedException`.

Most of these are primary-constructor parameters. The parser writes a
primary constructor as a constructor method with
`languageSpecific: { "csharp.primaryConstructor": true }`, and does not
write its captured parameters as members. Private fields are in the code
model, but has_state reads only public members and no builder reads the
rest.

## Relation properties

| Property    | Relations                        | Supported values                                  | In the example scan         |
| ----------- | -------------------------------- | ------------------------------------------------- | --------------------------- |
| name        | has_state, has_input, has_output | has_output is always `result`                     | Yes                         |
| cardinality | has_state                        | `1`, `0..1`, `*`                                  | `1` ×85, `0..1` ×2, `*` ×5  |
| cardinality | has_input                        | `1`, `0..1` (nullable or optional parameter), `*` | `1` ×82, `*` ×11; no `0..1` |
| cardinality | has_output                       | `1`, `0..1`, `*`                                  | `1` ×61 only                |
| position    | has_input                        | from 1                                            | Yes                         |
| order       | behavior_invokes_behavior        | from 1                                            | Yes                         |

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
| duration  | No. The only `TimeSpan` is a private field of `ConfirmOfferHandler`, not state. |

Targets of slot relations:

- has_state: value_object 36, entity 1, primitives 55
- has_input: value_object 71, command 6, domain_service 3, aggregate 2,
  event 2, query 2, entity 1, primitives 6
- has_output: value_object 33, domain_service 7, aggregate 6, event 5,
  entity 3, boolean 7

## Defects found

1. **The parser does not support C# 15 `union`.** The example has 3
   unions: `Order.PriceAgreement`, `Order.PriceConfirmation` and
   `Pricing.Discounts.Discount`. The .NET 11 SDK compiles them, but the
   parser's Roslyn 5.0.0 does not know the `union` keyword: it reads the two
   unions nested in `Order` as methods of `Order`, and it drops `Discount`.
   The parser reports 57 compiler errors in Sales.Domain and 11 calls it
   cannot bind. Effects:
   - The three `[ValueObject]` unions are not building blocks.
   - `Order` gets 5 wrong behaviors: `PriceAgreement`, `PriceConfirmation`,
     `CanChangePrice`, `IsValidOn`, `AgreementFor`.
   - The 5 case records (`NoAgreement`, `TemporaryAgreement`,
     `FinalAgreement`, `TemporaryConfirmation`, `FinalConfirmation`) are
     nested in `Order`, but they are scanned as `Sales.Orders.FinalAgreement`
     and so on, not as `Order FinalAgreement`.
   - The state `Order Item.PriceAgreement`,
     `OrderItemDetails.PriceAgreement` and `ProductDiscount.Discount` is
     lost, and so is the input `confirmation` of `Order Item.ConfirmPrice`.
   - `Discount.ApplyOn` is not a behavior.
   - Calls through the unions are not bound, so invocations from
     `Order.Add`, `Order.ConfirmPrices`, `Order.Place`, `Order Item`,
     `Order Factory`, `ClientLevelDiscounts.ApplyOn` and
     `ProductLevelDiscounts.ApplyOn` are lost.
2. **A delegate with a building-block attribute is dropped with no
   diagnostic,** because only class, struct, interface and enum are
   accepted. Of the block attributes, only `InAdapter` can be put on a
   delegate. The example has no such delegate.
3. **`[ExcludeFromScan]` is not read.** No stage reads
   `NoesisVision.Annotations.ExcludeFromScanAttribute`. In the example,
   `OrderPlacedHandler.Handle(Message)` carries it, but it is a public method
   of a block, so it becomes the behavior
   `Fulfillment.OrderPlacedHandler.Handle`, with two invocations of the
   other two behaviors of the handler.
4. **Slots whose type is not a block are lost.** has_state, has_input and
   has_output skip them (debug diagnostics only, 29 in this scan). In the
   example:
   - 12 are caused by defect 1.
   - 6 are typed by `AllOrderDetails` or `OnlineOrdering.OrderDetails`,
     which are not blocks: the results of both `OrderDetailsFinder.GetBy`
     and both `SqlOrderDetailsFinder.GetBy`, and the input `orderDetails` of
     `ProductsDeliveryModule.AddDeliveryRequestFor` and of its adapter.
   - 7 are DTOs with no attribute: `PlaceOrder.Quotes`, `ConfirmOffer.Quotes`
     and `OfferConfirmed.Quotes` (`ImmutableArray<QuoteDto>`),
     `PriceCart.CartItems` (`ImmutableArray<CartItemDto>`), and the results
     of the `Price cart`, `Calculate offer` and `Calculate quick quote`
     behaviors (`CartPriced`, `OfferCalculated`, `QuickQuoteCalculated`).
   - 2 are typed by the interface `OrderEvent`, which has no attribute: the
     input of `OrderEventsOutbox.Add` and of `SqlOrderEventsOutbox.Add`.
   - `OrderPlacedHandler.Handle(Message)`: `Message` is in the excluded
     TechnicalStuff project.
   - `Order.RestoreFrom(Order.Data)`: `Order.Data` has no attribute.
5. **has_state does not filter by block kind.** A public property typed by
   a repository or a service would become state, not a collaborator. All
   has_state targets in this example are entities, value objects or
   primitives, but two sources are not data: `Clock.Now` (a provider) and
   `SystemClock.Now` (an out adapter) each give a has_state `Now` of type
   `datetime`.

## Annotations in the example that no stage reads

| Annotation                                    | Where                                                                                      | System model concept                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `[assembly: Layer("…")]`                      | `SalesDeepModelLayerInfo.cs`, `SalesProcessModelLayerInfo.cs`, `SalesAdaptersLayerInfo.cs` | layer, layer_contains_block (task S3)           |
| `[assembly: Library]`                         | `TechnicalStuffLibraryInfo.cs`                                                             | library, library_contains_block (task S7)       |
| `[assembly: DeployableUnit("Main Monolith")]` | `Startup/StartupInfo.cs`                                                                   | deployable_unit, unit_contains_module (task S7) |
| `[IsNotSourceOfTruth]`                        | `AllOrderDetails`, `OnlineOrdering.OrderDetails`                                           | `sourceOfTruth` of has_state (task S4)          |
| `[ConnectsTo("…")]`                           | 11 of the 12 adapters (`SalesDB`, `Payments`, `Forex`, …)                                  | None                                            |
| `[Tag(Tag.CoreConcept)]`                      | `Order`                                                                                    | None                                            |
| `[ExcludeFromScan]`                           | `OrderPlacedHandler.Handle(Message)`                                                       | None; it should drop the method (defect 3, S2)  |

## Target rules

These rules are decided but not implemented yet. The decisions behind them
are listed in [Decisions](#decisions).

### Data blocks and non-data blocks

Several rules below split the building block kinds in two:

- **Data blocks** hold data: `aggregate`, `entity`, `value_object`,
  `command`, `event`, `query`.
- **Non-data blocks** do work: `domain_service`, `application_service`,
  `repository`, `factory`, `gateway`, `provider`, `publisher`,
  `in_adapter`, `out_adapter`, `technical_service`.

### Layers

A layer is attached to building blocks, not to modules. Each building block
is in at most one layer, found in this order of priority:

1. **Direct.** A `[Layer("…")]` (without `ApplyOnNamespace`) on the block's
   own type or, if it has none, on the nearest enclosing type that has one
   (Q3).
2. **Namespace.** A `[Layer("…", ApplyOnNamespace = true)]` on any type in
   the block's namespace or in a parent namespace; the nearest namespace up
   the tree wins (Q1). C# cannot put an attribute on a namespace, so this
   flag is how the package marks one.
3. **Assembly.** A `[assembly: Layer("…")]` in the project that holds the
   block.

The first level that applies wins. If two annotations with different names
apply at the same level (two types of one namespace, or two parts of a
partial type), the first in scan order wins, with an info diagnostic (Q2).

A layer is identified by its name: one `layer` element per name, whatever
the number of projects or namespaces that name it. Its source is the first
annotation that names it, in scan order (Q4). Each block in a layer gets a
`layer_contains_block` relation from the layer. A block that no level
reaches is in no layer.

`LayerAttribute` 0.2.1 is valid on assemblies, modules, classes, structs,
enums, interfaces and delegates, and has the properties `Name` and
`ApplyOnNamespace`.

### State and IsNotSourceOfTruth

- Only a data block has state. A non-data block has no has_state relation
  (Q10). In the example, `Clock.Now` and `SystemClock.Now` are no longer
  state.
- A state member is still a public property or public field, as now. Its
  type must resolve to a primitive or a data block. A member typed by a
  non-data block is a collaborator instead (see below).
- `HasStateRelation` gets the property `sourceOfTruth: boolean`, `true` by
  default (Q5). It is `false` when the property or field carries
  `[IsNotSourceOfTruth]`, and for every has_state of a block whose type
  carries it (Q6).
- `IsNotSourceOfTruth` is no building block kind and makes no element.
  `IsNotSourceOfTruthAttribute` 0.2.1 is valid on classes, structs,
  properties and fields.

### has_collaborator

A collaborator is a non-data block that a building block holds (Q7, Q8):

- The member can be a field, a property or a primary-constructor parameter,
  of any visibility.
- Its type must resolve, through collections and wrappers as for state, to
  a non-data block. A member typed by a data block or a primitive is no
  collaborator; if it is not public, it is not state either, so it makes
  no relation (for example `ClientLevelDiscounts._baseDiscount` and
  `Order._data`).
- A primary-constructor parameter counts only when the compiler captures
  it. A parameter that only initializes a field or a property counts once,
  through that member (Q9). A property and its backing field count once,
  through the property.
- One relation per member: `name` is the member name, `cardinality` comes
  from the type, as for has_state.

In the example this gives, among others: `CalculatePrices` →
`PriceListRepository`, `OfferModifiers`, `ExchangeRateProvider`;
`OfferModifiers` → `DiscountsRepository`; `PriceChangesPolicies` →
`AllowAnyPriceChanges`, `AllowPriceChangesIfTotalPriceIsLower`,
`ClientRepository`; `Order Factory` → `RiskManagementIntegration`;
`SpecialOffer` → `OfferModifier` (through `_fallbackModifier`); and the
collaborators of 8 of the 9 handlers.

### Delegates

A delegate can be a building block, for the kinds the package allows on a
delegate (Q11). In 0.2.1 that is only `InAdapter`. The compiler enforces the
attribute's targets, so the builder only needs to accept the `delegate`
type kind. A delegate block exposes one behavior, named after the delegate,
or after the `name` of a `[Behavior]` on it. Its inputs and output are the
delegate's parameters and return type (Q14).

### Libraries and deployable units

- A project with `[assembly: Library]` is a library (Q12). Its
  `library_contains_block` relations name the blocks declared in that
  project. A library that holds no block is not written. In the example,
  TechnicalStuff is the only project with the attribute, and the namespace
  settings exclude all its namespaces, so the scan writes no library.
- A project with `[assembly: DeployableUnit]` is a deployable unit (Q12).
  In the example that is Startup.
- A project without the attribute is neither, whether it is executable or
  not. The schema descriptions of `ScannedLibrary` ("an artifact of the
  build that is no executable") and `ScannedDeployableUnit` must say this.
- A library or unit is named by the attribute's `Name` when given, else by
  the assembly name (Q15). Startup's unit is `Main Monolith`.
- A deployable unit contains the modules of the blocks in its own project
  and in every project it references, transitively. A unit is written even
  when it contains no module (Q16). In the example, Startup references every
  project, so its unit contains all 20 modules.

### ExcludeFromScan

`[ExcludeFromScan]` drops the element it is on: a type (and so any block it
would make, with its behaviors and relations) or a member (a behavior, a
state member or a collaborator). With `ApplyOnNamespace = true` it drops
every type of the namespace. The attribute is valid on every target.

## Tasks

### Scanner

| Id  | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Fixes                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| S1  | Move the parser to a Roslyn version that knows `union` (the one in the .NET 11 SDK). Check the code model of a union and of its case records, and add a union to the C# scanner fixture.                                                                                                                                                                                                                                                                                                                       | Defect 1             |
| S2  | `ExcludeFromScan` as in [ExcludeFromScan](#excludefromscan): add it to the vocabulary and the `Metadata` shape, and drop the marked types, members and namespaces before the element builders run.                                                                                                                                                                                                                                                                                                             | Defect 3             |
| S3  | Layers as in [Layers](#layers). The metadata reader reads `Layer` on types and on the artifact (it now reads only nodes). A new builder writes `layers` and `layer_contains_block`; `scanner.ts` stops setting `layers: []`. Update the `ScannedLayer` description in the schema.                                                                                                                                                                                                                              | Layer gap            |
| S4  | State as in [State and IsNotSourceOfTruth](#state-and-isnotsourceoftruth): `stateRelationsOf` skips non-data sources and non-data targets; add `sourceOfTruth` to `HasStateRelation` with a default of `true`, so saved models still parse; read `IsNotSourceOfTruth` on types, properties and fields. Update the `HasStateRelation` description.                                                                                                                                                              | Defect 5             |
| S5  | has_collaborator as in [has_collaborator](#has_collaborator). The builder must stay language-neutral, so the C# facts reach it in a neutral form: the code normalizer (or the parser) writes an edge from the type to each member that can hold a collaborator, with captured primary-constructor parameters as such members. Only the parser knows which parameters are captured, so it must write that fact. Then add a `collaboratorRelationsOf` builder. Update the `HasCollaboratorRelation` description. | Collaborator gap     |
| S6  | Delegates as in [Delegates](#delegates): accept the `delegate` type kind in `buildingBlocksOf`, and give it its one behavior (Q14).                                                                                                                                                                                                                                                                                                                                                                            | Defect 2             |
| S7  | Libraries and deployable units as in [Libraries and deployable units](#libraries-and-deployable-units). `scanner.ts` stops setting `libraries: []` and `deployableUnits: []`. Update the schema descriptions.                                                                                                                                                                                                                                                                                                  | Library and unit gap |
| S8  | `NoesisVision.Annotations`: allow `[Event]` on interfaces (Q13), and release the package.                                                                                                                                                                                                                                                                                                                                                                                                                      | Needed by E3         |
| S9  | Bring `docs/arch/system-model-builder.md` and `docs/plans/code-model-to-system-model.md` in line with S2 to S7.                                                                                                                                                                                                                                                                                                                                                                                                | —                    |

### Example

| Id  | Task                                                                                                                                                           | Fixes             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| E1  | Add `[ValueObject]` to `AllOrderDetails` and `OnlineOrdering.OrderDetails`, keeping their `[IsNotSourceOfTruth]`. Their state then has `sourceOfTruth: false`. | Defect 4, 6 slots |
| E2  | Add `[ValueObject]` to `QuoteDto`, `CartItemDto`, `CartPriced`, `OfferCalculated`, `QuickQuoteCalculated` and `Order.Data` (Q13).                              | Defect 4, 8 slots |
| E3  | Add `[Event]` to the interface `OrderEvent`, after S8 (Q13).                                                                                                   | Defect 4, 2 slots |
| E4  | Add a direct `[Layer]` and a `[Layer(…, ApplyOnNamespace = true)]` somewhere in the example, so the scan shows all three levels of the layer rule.             | Test of S3        |
| E5  | Add `[IsNotSourceOfTruth]` to one property or field of a data block, so the scan shows the member form next to the type form of E1.                            | Test of S4        |

After S1 and E1 to E3, the only lost slot left is
`OrderPlacedHandler.Handle(Message)`: `Message` is in the excluded
TechnicalStuff project, and the method carries `[ExcludeFromScan]`, so S2
drops it anyway.

## Decisions

| Question | Decision                                                                                                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1       | A namespace layer reaches sub-namespaces; the nearest namespace with one wins.                                                                                                                              |
| Q2       | Two layers at the same level: the first in scan order wins, with an info diagnostic.                                                                                                                        |
| Q3       | A nested type takes the direct layer of its outer type, before the namespace layer.                                                                                                                         |
| Q4       | A layer is identified by its name across projects; its source is the first annotation in scan order.                                                                                                        |
| Q5       | has_state gets `sourceOfTruth: boolean`, `true` by default.                                                                                                                                                 |
| Q6       | `IsNotSourceOfTruth` on a type marks every has_state of that type.                                                                                                                                          |
| Q7, Q8   | Collaborators are the non-data blocks held, whatever the member form (field, property, primary-constructor parameter) and visibility. All non-data kinds count, adapters and application services included. |
| Q9       | A primary-constructor parameter counts only when captured; one that initializes a member counts through the member.                                                                                         |
| Q10      | A target that is a non-data block makes a collaborator, not state; a non-data block has no state at all.                                                                                                    |
| Q11      | A delegate can be a block, for the kinds the package allows on a delegate (`InAdapter` today).                                                                                                              |
| Q12      | A library or deployable unit only where `[assembly: Library]` or `[assembly: DeployableUnit]` says so. A library with no block is not written.                                                              |
| Q13      | `AllOrderDetails`, `OnlineOrdering.OrderDetails`, the DTOs and `Order.Data` become `[ValueObject]`; `OrderEvent` becomes `[Event]` once the package allows it on interfaces.                                |
| Q14      | A delegate block exposes one behavior, named after the delegate or its `[Behavior]` name, with the delegate's parameters and return type.                                                                   |
| Q15      | A library or unit takes the attribute's `Name` when given, else the assembly name.                                                                                                                          |
| Q16      | A unit contains the modules of its project and of every project it references, transitively; a unit with no module is still written.                                                                        |
