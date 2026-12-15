# Plan: inferred `depends_on` relations

The system model holds only what a scan finds in the code: every relation in
`SystemModel.relations` is read off a member, a call or a containment. A
reader also wants to know which building blocks, and which modules, depend on
which. Nothing in the code states that. It follows from relations the model
already holds.

This plan adds two **inferred** relations. The backend works them out each
time they are asked for, for the newest scan or for a design document applied
to it. They are never written to a scan or a design document. The page and
the agents (MCP) both ask the backend for them. Neither holds a rule of its
own.

**Status (2026-12-15):** built, uncommitted. Everything below is in, except
the page pieces listed under [Not built yet](#not-built-yet), which are new
visual patterns and wait for an approved design.

## The rules

**Building block A depends on building block B** (`A ≠ B`, B a building
block the model lists) when any of these holds:

1. `has_state` A → B: A holds state typed by B.
2. `behavior_invokes_behavior` X → Y, where A `exposes` X and B `exposes` Y:
   a behavior of building block A calls a behavior of building block B.
3. `has_input` X → B, where A `exposes` X: a behavior of A takes B as an
   input.
4. `has_output` X → B, where A `exposes` X: a behavior of A gives B back.
5. `extends` A → B: A extends or implements B. Only a direct `extends`
   counts: A extending B and B extending C gives no A → C.

A type that is a primitive gives no dependency (rules 1, 3, 4), nor does a
building block's own type in its signature (a factory's `create` giving back
its own building block), nor a behavior no building block exposes. An input
or output typed by a building block that does the work (a repository, a
gateway) counts like any other.

**Module A depends on module B** when a building block inside A depends on a
building block inside B, and neither module contains the other.

- "Inside" a module means at any depth: the building blocks the module
  `module_contains_block`, and those of every module it
  `module_contains_module`, down the tree.
- "Neither contains the other" keeps a module from depending on its own
  sub-module, or on the module round it. A building block of `Sales.Orders`
  that depends on one standing directly in `Sales` gives no module
  dependency: `Sales` contains `Sales.Orders`. The dependency stays visible
  between the two building blocks.
- One building-block dependency so gives a module dependency at each level
  where the two trees part. A building block of `Sales.Orders` that depends on
  one of `Billing.Invoices` gives `Sales.Orders → Billing.Invoices`,
  `Sales.Orders → Billing`, `Sales → Billing.Invoices` and `Sales → Billing`.

The "contains" of the request reads as the model's own containment: `exposes`
from a building block to its behaviors, `module_contains_block` from a module
to its building blocks, and `module_contains_module` from a module to its
sub-modules.

On the ecommerce-dotnet fixture the rules give 231 building-block
dependencies and 40 module dependencies.

## Decisions

| Topic                | Decision                                                                                                                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kinds                | `building_block_depends_on_building_block` and `module_depends_on_module`. They name the element kinds whole, as their ids do (`building_block\|…`), not the shorter `block` of `module_contains_block`                                                                                         |
| Worked out when read | Never stored. The scan JSON, the `SystemModel` contract and the design document schema stay as they are                                                                                                                                                                                         |
| Not in `Relation`    | The two kinds are a union of their own, `Dependency`, not members of the `Relation` union. `DesignedRelation` reuses the `Relation` schemas, so a member there would let a design write a dependency by hand                                                                                    |
| Evidence             | Each dependency carries `via`: the keys (`relationKeyOf`) of what it follows from. A building-block dependency lists its `has_state`, `behavior_invokes_behavior`, `has_input`, `has_output` and `extends` relations. A module dependency lists the building-block dependencies it follows from |
| One per direction    | One relation per ordered pair `(from, to)`, however much evidence. A → B and B → A are two relations. No relation from an element to itself                                                                                                                                                     |
| Containing modules   | A module and a module it contains, at any depth, never depend on each other                                                                                                                                                                                                                     |
| Removing a module    | A design that removes a module also removes or moves every building block in it: no building block stands outside a module, so no module dependency is lost through one                                                                                                                         |
| No cycles exposed    | No answer, route or tool says anything of cycles                                                                                                                                                                                                                                                |
| Logic on the backend | The rules, the walk of the module tree, applying a design to the model and the comparison with the scan all live in the backend. The page imports the backend's types only (AGENT.md); it asks and draws                                                                                        |
| One merge            | `applyDesignDoc` in the backend is the one merge of a design into a model. The page's design exploration reads its answer over a route instead of merging the design itself                                                                                                                     |
| Plain reads          | Every answer is a `GET`. The backend reads the newest scan and the design document from the store itself                                                                                                                                                                                        |
| A design's answer    | The dependencies of the model with the design done, each marked `added` or `kept` against the newest scan's, plus the scan's the design takes away, marked `removed`. Before the first scan the design is applied to an empty model, so every dependency is added                               |
| One handler, two ins | Each answer is one `Handler` in `app/`. The UI route and the MCP tool call the same one                                                                                                                                                                                                         |

## Backend

- `app/system-model/dependencies.ts`: the `Dependency` schemas and
  `dependenciesOf(model)`.
- `app/system-model/relation-key.ts`: moved here from `app/design-docs/`.
- `app/system-model/find-newest-dependencies.ts`: the newest scan's
  dependencies, `null` before the first scan.
- `app/design-docs/apply-design-doc.ts`: `applyDesignDoc(model, doc)` gives
  the model with the design done, what it removes still in and marked, with
  `changes` (by id) and `designed` (the modules, building blocks, behaviors,
  actors and manual processes it speaks of). `withoutRemoved` takes out what
  the design removes and every relation from or to it. `emptyModelFor` is the
  model under a design before the first scan.
- `app/design-docs/design-over-newest-scan.ts`: a design document applied to
  the newest scan, read together; both handlers below start from it.
- `app/design-docs/find-design-doc-overlay.ts`: the handler for the page's
  overlay.
- `app/design-docs/designed-dependency.ts`: the `DesignedDependency` schema
  and `designedDependenciesOf(before, after)`.
- `app/design-docs/find-design-doc-dependencies.ts`: the handler for a
  design's dependencies.
- UI routes:
  - `GET /ui/system-models/newest/dependencies` → `{ dependencies }`
  - `GET /ui/changes/:change/design-docs/:id/overlay` → `{ overlay }`
  - `GET /ui/changes/:change/design-docs/:id/dependencies` → `{ dependencies }`
- MCP tools, both read-only:
  - `get_newest_dependencies`: `{ dependencies: Dependency[] | null }`; its
    text gives the counts by kind.
  - `get_design_doc_dependencies_in_change` (`change`, `id`):
    `{ dependencies: DesignedDependency[] }`; its text names the module
    dependencies the design adds and removes.
- Skills: `create-design-doc`, its alternatives brief, and
  `update-design-doc` call `get_design_doc_dependencies_in_change` after
  saving, and report the module dependencies the design adds and removes.

## Frontend

- `system-model.api.ts`: `newestDependencies(scan)`, keyed by the scan it is
  read for.
- `design-docs.api.ts`: `designDocOverlay` and `designDocDependencies`,
  keyed by the design document and the scan they were read over, so an edit
  or a new scan reads them again.
- `design-doc-overlay.ts`: `overlayOf` now only reads the backend's answer;
  the merge is gone.
- Exploration: a drawn kind `dependsOn` ("Depends on"), off by default, a
  solid pink line with an open arrow (`relationEdges` in `theme.ts`, the
  tokens in `web-types.json`), and its reaches "Depends on" and "Depended on
  by". `explorationOf(model, dependencies)` draws them as it draws the
  model's relations. The system model's exploration draws the newest scan's;
  a design's draws its own, without those it removes. Between modules, a
  dependency crossing a border joins a bundle, which already lists its
  relations by direction.

## Not built yet

New visual patterns, which wait for an approved design (the design-system
skill):

- A dependency taken in hand: a click on its line, its `via` listed in the
  details dock. Today no line can be taken in hand.
- A dependency the design adds or removes, drawn as added or removed. Today a
  line cannot say what a design does to it.
- A "Dependencies" list in the design document of the module dependencies the
  design adds and removes.
