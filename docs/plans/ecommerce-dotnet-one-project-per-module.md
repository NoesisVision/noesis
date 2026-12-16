# ecommerce-dotnet: one project per module, layer on each type

Status: built in part

## 1. Goals and scope

- Merge `Sales.Domain`, `Sales.Application` and `Sales.Adapters` into one project, `Sales`.
  Namespaces stay as they are: they already name business concepts (`Orders`, `Pricing`,
  `WholesaleOrdering`, …), because all three projects share `RootNamespace=MyCompany.ECommerce.Sales`.
  Files of one namespace that live in two projects today end up in one folder.
- The layer moves from `[assembly: Layer(...)]` to `[Layer(...)]` on each type.
  `LayerAttribute` 0.2.3 allows class, struct, enum, interface and delegate, and the scanner
  places a nested type in the layer of its enclosing type (`layer-placement.ts`).
- Code that another system could use moves to `NoesisVision.TechToolkit`
  (`toolkits/dotnet/tech`). `TechnicalStuff` is removed.
- Behaviour stays: the specs (`dotnet run --project examples/ecommerce-dotnet/Sales/Sales.Specs`)
  pass after every commit, and a scan finds the same building blocks, layers, behaviors and
  relations as before. Only artifact names and source paths change.
- Not in scope: `Startup` and `Sales.Specs` stay separate projects. `server/frontend/test/fixtures/ecommerce-dotnet.system-model.json`
  is a frozen input for a layout test and is not re-scanned.

## 2. Rules for every step

1. Behaviour stays. Each step is a move or an extraction. After each commit:
   `dotnet build examples/ecommerce-dotnet/MyCommerce.slnx`, the specs and
   `dotnet build examples/ecommerce-dotnet-ui-spike` pass; for a toolkit step,
   `dotnet test` in `toolkits/dotnet`.
2. Files move with `git mv`, so history follows them.
3. No drive-by fixes. Dead code found on the way is removed in a commit of its own.
4. The rules in `.agents/rules/architecture.md` and `csharp.md` hold (A8: nothing is moved to the
   toolkit that has no user today).
5. Commits go on `main`, one per step, with the `commit-message` skill.

## 3. Shared foundations: what moves to TechToolkit

Today in `examples/ecommerce-dotnet/TechnicalStuff`, used by Sales:

| Type                                         | Users today                                           | New home (proposed, see D3)         |
| -------------------------------------------- | ----------------------------------------------------- | ----------------------------------- |
| `DomainError`                                | 15 files (domain, services, specs, Startup, ui-spike) | `NoesisVision.TechToolkit`          |
| `CorruptedDataError`                         | `Orders/Order.cs`                                     | `NoesisVision.TechToolkit`          |
| `DesignError`                                | `DomainEventHandler` (inside TechnicalStuff)          | `NoesisVision.TechToolkit`          |
| `ValueObject<T>`                             | 6 ids and value objects                               | `NoesisVision.TechToolkit`          |
| `EnumExtensions.ToDomainModel<T>`            | 4 files in the services and DTO mapping               | `NoesisVision.TechToolkit`          |
| `Message`, `Command`, `Query`, `DomainEvent` | 10 commands, queries and events                       | `NoesisVision.TechToolkit.Messages` |
| `MessageHandler`, `DomainEventHandler<T>`    | `Fulfillment/OrderPlacedHandler`                      | `NoesisVision.TechToolkit.Messages` |

Each gets a test in `NoesisVision.TechToolkit.Tests` where it has behaviour (`ToDomainModel`,
`DomainEventHandler` dispatch and its `DesignError`), and a section in the toolkit README.

Unused today (see D2): `MessageTypes`, `HashCodeExtensions`, `ValueObjectExtensions`, `ValueObjectMeta`.

Kept in Sales, and why:

- `Time/Clock` and `SystemClock`: a port of the Sales domain (`[Provider]`) and its adapter;
  they are building blocks of the model.
- `OrderEventsOutbox`, `OrderEvent`: Sales concepts.
- `Commons/Money`, `Currency`, `Percentage`, `TaxId`: business types of this domain.
- `TaskTupleAwaiter`: a third-party package. `Sales` references it directly; today it comes
  through `TechnicalStuff`.
- The fakes in `Sales.Specs/Support` (except `FakeRegistration`, see D5): Sales-specific.

The toolkits release under one version (`toolkits/dotnet/Directory.Build.props`), so both go to
`0.2.0`. You publish them by hand; the example switches to `0.2.0` after that.

## 4. The new Sales project

`Sales/Sales/Sales.csproj` (see D1), `RootNamespace` and `AssemblyName`:
`MyCompany.ECommerce.Sales` / `Sales`. References: `NoesisVision.Annotations` 0.2.3,
`NoesisVision.TechToolkit`, `TaskTupleAwaiter` 2.1.0. `InternalsVisibleTo` keeps the Startup
assembly; the one to `MyCompany.ECommerce.Sales.IntegrationTests` names no project and goes.

Folders after the merge (no file name collides; checked):

- `Clients/`, `ExchangeRates/`, `Orders/`, `Pricing/`, `Time/`, `Integrations/RiskManagement/`:
  domain types and their `Sql…`/`…Adapter` classes side by side.
- `OnlineOrdering/`, `WholesaleOrdering/`, `Fulfillment/`, `Integrations/Payments/`,
  `Integrations/ProductsDelivery/`: application types and their adapters side by side.
- `Commons/`, `Products/`, `SalesChannels/`: domain only.
- Root: `OrderEvent`, `OrderEventsOutbox`, `SqlOrderEventsOutbox`.

Layer per type: `[Layer("Domain")]`, `[Layer("Application")]` or `[Layer("Adapters")]` on every
top-level type, by the project it comes from. A partial type (`Order`) carries it once, in
`Order.cs`; its nested types (`Order.Repository`, `Order.Factory`, `Order.Item`, …) inherit it.
`SalesDeepModelLayerInfo`, `SalesProcessModelLayerInfo` and `SalesAdaptersLayerInfo` go: their
`Assembly` property has no user, and their assembly attributes are replaced by the type ones.

Enforcement: today the compiler forbids Domain → Application → Adapters dependencies by
project references. After the merge only a test can (see D4).

## 5. Decisions

- **D1. Where the project lives.** (a) `Sales/Sales/Sales.csproj`, beside `Sales/Sales.Specs`,
  so the specs path in CI and in the `write-dotnet-specs` skill stays; (b) `Sales/Sales.csproj`
  with `Sales.Specs` moved out to the root. Recommended: (a). → (a)
- **D2. Unused TechnicalStuff code** (`MessageTypes`, `HashCodeExtensions`,
  `ValueObjectExtensions`, `ValueObjectMeta`). (a) delete in a commit of its own; (b) move to the
  toolkit too. Recommended: (a), rule A8. → (a)
- **D3. Toolkit namespaces.** (a) errors, `ValueObject<T>` and `ToDomainModel` in
  `NoesisVision.TechToolkit`, the message types in `NoesisVision.TechToolkit.Messages`;
  (b) everything flat in `NoesisVision.TechToolkit`, like the use case types today.
  Recommended: (a); `Message`, `Command` and `Query` are common names that a flat
  `using NoesisVision.TechToolkit;` would bring into every file. → (a)
- **D4. Layer rules after the merge.** (a) an `ArchitectureTests` test project in the example,
  with ArchUnitNET: every type of `Sales` has a layer; Domain uses neither Application nor
  Adapters; Application does not use Adapters; run in CI beside the specs; (b) a reusable rule
  set (layer read from `[Layer]`) as a new toolkit package, then (a) on top of it; (c) no test now.
  Recommended: (a). The rule set moves to a toolkit when a second system needs it (A8). → (c), no test now; enforcement is left to review and the scan.
- **D5. `Sales.Specs/Support/FakeRegistration.Fake<TService, TFake>`** is reusable, but test-only.
  (a) to `NoesisVision.BddToolkit`, where tests already take their helpers from; (b) to
  TechToolkit; (c) stays. Recommended: (a), since TechToolkit ships in production code. → (a)

## 6. Steps

1. `chore(examples)`: delete the unused TechnicalStuff code (D2).
2. `improvement(examples)`: merge the three Sales projects into `Sales` (D1), `[Layer]` on each
   type, layer-info files removed, `Startup`, solution and `Sales.Specs` references updated.
3. (dropped: D4 → no test now.)
4. `feat(toolkits)`: the types of section 3 (and `Fake`, D5) in the toolkits, with tests and
   README sections; version `0.2.0`. Then you publish both packages.
5. `improvement(examples)`: the example takes the toolkits `0.2.0`; `TechnicalStuff` removed;
   `namespacesToExclude` dropped from `.noesis/settings.json`; usings in Sales, Specs, Startup
   and the ui-spike updated.
6. `chore(examples)`: a new scan in `.noesis/graph/system-models/`, compared with the last one
   (same blocks, layers, behaviors, relations); `examples/README.md` describes the new layout;
   this plan deleted.

Steps 1–2 need nothing published and can go first; step 5 waits for your publish of step 4.
