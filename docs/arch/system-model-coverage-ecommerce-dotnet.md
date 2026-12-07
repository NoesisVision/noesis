# System model coverage: C# scanner and the ecommerce-dotnet example

Status as of 2026-12-07, `main` at `4a47049c`, with `examples/ecommerce-dotnet`
as in the working tree (not committed yet).

This document lists every concept of the system model (elements, relations
and their properties). For each one it states whether the C# scanner builds
it and whether the `examples/ecommerce-dotnet` code contains it.

## Method

The findings come from reading the code and from running the real pipeline
on the example:

1. `CSharpParser` ran the C# parser (`code-parsers/dotnet`, Roslyn 5.0.0)
   on `examples/ecommerce-dotnet`, which holds `MyCommerce.slnx`.
2. `SystemModelBuilder` built the system model from the parser output, with
   the namespace settings in the example's `.noesis/settings.json`: the
   `MyCompany.ECommerce` namespace prefix is skipped and
   `*.TechnicalStuff.*` is excluded.
3. `SystemModel.parse` validated the result.

These are the two stages of `Scanner.scan()`
(`server/backend/src/app/scanners/scanner.ts`). To reproduce, install
`noesis-parse-csharp` (see `examples/README.md`), run
`bun run dev:ecommerce-dotnet` and press Scan.

Result: 20 modules, 72 building blocks, 66 behaviors, 2 actors and 414
relations.

Sources read:

- Schema: `server/backend/src/app/system-model/system-model.ts`,
  `server/backend/src/app/element-id.ts`
- Pipeline: `server/backend/src/app/scanners/scanner.ts`,
  `system-model-builders/build-system-model.ts`,
  `system-model-builders/csharp.vocabulary.ts`
- Annotation package: `NoesisVision.Annotations` 0.1.3

## Elements

| Element              | C# scanner                                                                                                                                                     | In example code                                                                                                                                         | Scan result                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| module               | Yes. Built from the namespace of each building block, and every parent namespace, after the namespace settings are applied.                                    | Yes                                                                                                                                                     | 20                                  |
| building_block       | Yes. A class, struct, interface or enum with a Noesis building-block attribute.                                                                                | Yes, 75 annotated types                                                                                                                                 | 72 (see defect 1)                   |
| behavior             | Yes. Public methods of a block, and methods marked `[DomainBehavior]` or `[EntryPoint]`. Overloads are merged by name; the overload with most parameters wins. | Yes                                                                                                                                                     | 66, of which 5 are wrong (defect 1) |
| actor                | Yes. `[Actor]` on a behavior's method (or a method it overrides or implements) or on the block type.                                                           | Yes, 8 `[Actor]` annotations on handler `Handle` methods: RetailClient, WholesaleClient                                                                 | 2                                   |
| rule                 | No. The builder always returns `[]`. The schema expects `Rule:` in feature files.                                                                              | No `.feature` files                                                                                                                                     | 0                                   |
| scenario             | No. The builder always returns `[]`.                                                                                                                           | No                                                                                                                                                      | 0                                   |
| manual_process       | No. The builder always returns `[]`.                                                                                                                           | No. The example has no `[Process]` attribute.                                                                                                           | 0                                   |
| deployable_unit      | No. `scanner.ts` always sets `[]`. The parser outputs `artifact.executable`, but no builder reads it.                                                          | No. All 3 projects have `executable=false`.                                                                                                             | 0                                   |
| library              | No. `scanner.ts` always sets `[]`.                                                                                                                             | Yes. 3 class-library projects: Sales.Domain, Sales.Application, TechnicalStuff.                                                                         | 0                                   |
| layer                | No. `scanner.ts` always sets `[]`.                                                                                                                             | Yes. `[assembly: EntitiesLayer]` in Sales.Domain and `[assembly: UseCasesLayer]` in Sales.Application. The parser keeps them in `artifact.annotations`. | 0                                   |
| deployment_container | No. `scanner.ts` always sets `[]`.                                                                                                                             | No infrastructure-as-code files                                                                                                                         | 0                                   |

Note on layers: the schema expects a layer annotation on a package or
namespace. The example puts it on the assembly.

## Element properties

### id and name

- Set for every scanned element.
- A building block or behavior can take its name from the attribute's
  `name` argument. The example never does this.
  `[ExternalSystemIntegration("Payments")]` sets `externalSystemName`, not
  `name`, so the block keeps the name `PaymentsModule`.
- A nested type's name joins the outer and inner type names with a space,
  for example `Order Factory` and `Order Repository`. The case records of
  the two unions are an exception (defect 1).
- Two pairs of blocks share a name in different modules:
  `PlaceOrderHandler` and `OrderDetailsFinder`, once in `OnlineOrdering` and
  once in `WholesaleOrdering`. Their ids differ.

### description

- Building blocks and behaviors take it from
  `[ShortDescription(markdownText)]` or from an XML doc comment.
- Modules and actors always get `null`.
- In the example only `Order` has `[ShortDescription]`. No file has `///`
  comments.

### source (path, startLine, endLine)

- Set for every scanned element; all have `endLine`.
- A partial class takes the location of its first part. `Order` points to
  `Order.Data.cs`, not `Order.cs`.
- A module takes the location of the first namespace declaration that maps
  to it. `module|Sales` points to `Sales/Sales.Domain/Clients/ClientId.cs`.
- An actor takes the location of the first method that names it, for
  example `actor|RetailClient` points to `OnlineOrdering/PlaceOrderHandler.cs`.

### building_block.type

| Kind                 | C# attribute                                | In example                                                                                                          |
| -------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| aggregate            | `DddAggregate`                              | Yes, 1 (`Order`)                                                                                                    |
| entity               | `DddEntity`                                 | Yes, 2 (`OrderHeader`, `OrderNote`)                                                                                 |
| value_object         | `DddValueObject`, `ReadModel`               | Yes, 32 (30 `DddValueObject` + 2 `ReadModel`); 3 more are lost (defect 1)                                           |
| domain_service       | `DddDomainService`                          | Yes, 13                                                                                                             |
| repository           | `DddRepository`                             | Yes, 6                                                                                                              |
| factory              | `DddFactory`                                | Yes, 3                                                                                                              |
| external_integration | `ExternalSystemIntegration`                 | Yes, 4 (`ExchangeRateProvider`, `PaymentsModule`, `ProductsDeliveryModule`, `RiskManagementIntegration`)            |
| command              | `Command`                                   | Yes, 1 (`OnlineOrdering.PlaceOrder`). 8 other record structs that implement `Command` have no attribute (defect 5). |
| event                | `Event`, `DddDomainEvent`                   | Yes, 1 (`OnlineOrdering.OrderPlaced`). The other events have no attribute.                                          |
| application_service  | `DddApplicationService`                     | Yes, 9 (all handler classes in Sales.Application)                                                                   |
| query                | `Query`                                     | No                                                                                                                  |
| in_adapter           | No mapping in the C# or the Java vocabulary | No                                                                                                                  |
| out_adapter          | No mapping in the C# or the Java vocabulary | No                                                                                                                  |
| technical_service    | No mapping in the C# or the Java vocabulary | No                                                                                                                  |

### Other element properties

`rule.kind`, `scenario.steps` and the `ArtifactName` of deployable units and
libraries have no scanner support, because those elements are not scanned.

## Relations

| Relation                  | C# scanner                                                                                                          | In example code                       | Scan result |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------- |
| module_contains_module    | Yes                                                                                                                 | Yes                                   | 19          |
| module_contains_block     | Yes                                                                                                                 | Yes                                   | 72          |
| extends                   | Yes. `EXTENDS` and `IMPLEMENTS` edges where both ends are blocks.                                                   | Yes                                   | 11          |
| has_state                 | Yes. In C#: public properties and public fields that are not static, const, events, indexers or compiler-generated. | Yes                                   | 66          |
| exposes                   | Yes                                                                                                                 | Yes                                   | 66          |
| has_input                 | Yes                                                                                                                 | Yes                                   | 67          |
| has_output                | Yes. `Task<T>` is unwrapped; `void` and `Task` give no output.                                                      | Yes                                   | 49          |
| behavior_invokes_behavior | Yes. Follows calls through methods that are not behaviors, but not through constructors.                            | Yes                                   | 64          |
| has_collaborator          | No builder                                                                                                          | Yes (see below)                       | 0           |
| unit_contains_module      | No                                                                                                                  | No                                    | 0           |
| library_contains_block    | No                                                                                                                  | Yes (through the projects)            | 0           |
| layer_contains_block      | No                                                                                                                  | Yes (through the assembly attributes) | 0           |
| process_invokes_behavior  | No                                                                                                                  | No                                    | 0           |
| behavior_governs_rule     | No                                                                                                                  | No                                    | 0           |
| process_governs_rule      | No                                                                                                                  | No                                    | 0           |
| illustrates               | No                                                                                                                  | No                                    | 0           |
| performs                  | No                                                                                                                  | No                                    | 0           |
| container_contains_unit   | No                                                                                                                  | No                                    | 0           |

Collaborators in the example:

- `CalculatePrices(PriceListRepository, OfferModifiers, ExchangeRateProvider)`
- `PriceChangesPolicies(AllowAnyPriceChanges, AllowPriceChangesIfTotalPriceIsLower, ClientRepository)`
- `Order.Factory(RiskManagementIntegration)`
- The 9 handlers, for example
  `AddToOrderHandler(Order.Repository, OrderEventsOutbox)`
- `SpecialOffer._fallbackModifier` (a private field typed `OfferModifier`)

Most of these are primary-constructor parameters. The parser does not output
captured primary-constructor parameters as members, so even a
has_collaborator builder would not see them. Private fields are not state in
C# (only public properties and fields are), so `_fallbackModifier` is not
in the model either.

The schema has no relation between an actor and a behavior. An actor links
only through `performs` to a manual process, and manual processes are not
scanned. So the 2 scanned actors have no relations.

## Relation properties

| Property    | Relations                        | Supported values                                  | In the example scan         |
| ----------- | -------------------------------- | ------------------------------------------------- | --------------------------- |
| name        | has_state, has_input, has_output | has_output is always `result`                     | Yes                         |
| cardinality | has_state                        | `1`, `0..1`, `*`                                  | `1` ×56, `0..1` ×3, `*` ×7  |
| cardinality | has_input                        | `1`, `0..1` (nullable or optional parameter), `*` | `1` ×57, `*` ×10; no `0..1` |
| cardinality | has_output                       | `1`, `0..1`, `*`                                  | `1` ×49 only                |
| position    | has_input                        | from 1                                            | Yes                         |
| order       | behavior_invokes_behavior        | from 1                                            | Yes                         |

Slot types (`TypeId`): a building block or a primitive.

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

- has_state: value_object 38, entity 2, primitives 26
- has_input: value_object 56, domain_service 3, command 1, event 1,
  aggregate 1, primitives 5
- has_output: value_object 30, domain_service 6, aggregate 5, event 1,
  entity 1, boolean 6

## Defects found

1. **The parser does not support C# 15 `union`.** The example has 3
   unions: `Order.PriceAgreement`, `Order.PriceConfirmation` and
   `Pricing.Discounts.Discount`. Roslyn 5.0.0 does not know the `union`
   keyword: it reads the two unions nested in `Order` as methods of `Order`,
   and it drops `Discount`. Sales.Domain gets 54 compiler errors and 11 calls
   the parser cannot bind. Effects:
   - The three `[DddValueObject]` unions are not building blocks.
   - `Order` gets 5 wrong behaviors: `PriceAgreement`, `PriceConfirmation`,
     `CanChangePrice`, `IsValidOn`, `AgreementFor`.
   - The 5 case records (`NoAgreement`, `TemporaryAgreement`,
     `FinalAgreement`, `TemporaryConfirmation`, `FinalConfirmation`) are
     nested in `Order`, but they are scanned as `Sales.Orders.FinalAgreement`
     and so on, not as `Order FinalAgreement`.
   - The state `OrderItemDetails.PriceAgreement` and
     `ProductDiscount.Discount` is lost.
   - `Discount.ApplyOn` is not a behavior.
   - Calls through the unions are not bound, so invocations from
     `Order.ConfirmPrices`, `Order.Place`, `Order.Item` and `Order.Factory`
     are lost.
2. **A delegate with a building-block attribute is dropped with no
   diagnostic,** because only class, struct, interface and enum are
   accepted. The example no longer has such a delegate:
   `Pricing.OfferModifier2` was removed. The scanner gap remains.
3. **`[EntryPoint]` behaviors on a class that is not a block are dropped.**
   The builder reports this as an info diagnostic. The example no longer has
   this case: `OrderPlacedHandler` is an application service, and its
   `[EntryPoint]` attributes were removed.
4. **An `[Actor]` on a method of a class that is not a block is dropped with
   no diagnostic.** The actor builder reads only behaviors and block types.
   The example no longer has this case: all 8 `[Actor]` annotations are on
   `Handle` methods of the handlers, which are now application services, so
   both actors are found.
5. **Slots whose type is not a block are lost.** has_state, has_input and
   has_output skip them (debug diagnostics only, 16 in this scan). In the
   example:
   - 7 handler `Handle` methods lose their only input, because the command
     has no `[Command]` attribute: `PriceCart`, `AddToOrder`,
     `ConfirmOffer`, `CreateOrder`, `GetOffer`, `GetQuickQuote` and
     `WholesaleOrdering.PlaceOrder`.
   - `PlaceOrder.Quotes` is typed `ImmutableArray<QuoteDto>`; `QuoteDto` has
     no attribute.
   - `Order.RestoreFrom(Order.Data)`: `Order.Data` has no attribute.
   - The rest are caused by defect 1.
6. **has_state does not filter by block kind.** A public property typed by
   a repository or a service would become state, not a collaborator. In this
   example all has_state targets are entities, value objects or primitives,
   so no wrong relation appears.

## Annotations in the example that no reader reads

| Annotation                                               | Where                                                         | Possible system model concept |
| -------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------- |
| `[assembly: EntitiesLayer]`, `[assembly: UseCasesLayer]` | `SalesDeepModelLayerInfo.cs`, `SalesProcessModelLayerInfo.cs` | layer, layer_contains_block   |
| `[assembly: DomainModel]`                                | both Sales projects                                           | None                          |
| `[PublicContract]`                                       | `PlaceOrder`, `PlaceOrderHandler.Handle`                      | None                          |
| `[Pure]`                                                 | `OfferModifier`, `QuoteModifier`, `PriceModifier`             | None                          |
