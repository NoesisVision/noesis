# Plan: relations between modules, and locking onto a module

The system-model exploration draws every relation card to card, also when
it crosses a module border. On a real model (ecommerce-dotnet: 20 modules,
110 blocks, 90 behaviors, 147 drawn relations) those lines run the length of
the canvas and cross each other. Only from far off does `graphInDetail`
lift them to the modules, one line per kind.

This plan does two things:

1. **Bundles.** At every zoom, relations that cross a module border become
   one line per pair of sibling modules, with a count for each kind. A click
   lists the relations behind it in the sidebar and draws none of them.
2. **Lock (B3).** You can lock onto a module or sub-module. The view zooms
   to it, and everything outside it dims and stops taking clicks. Nothing is
   laid out again.

**Status (2026-12-10):** the lock (2) is dropped for now. The rows and step
about it stay below for later and are not being built. Bundles are built on the
branch, always on (no flag), steps 1–4 in a first cut. Two changes from the
original plan:

- The line and the pill keep their size on the screen at any zoom. A `--zoom`
  CSS variable is written on the canvas as it moves.
- Below a quarter size (`modules` detail), a module's edge is drawn darker
  (`--noesis-diagram-module-border-far`) and 2px on the screen.

**Line look (2026-12-10): variant B, "Ports", without arrowheads.** It was
picked from the "Lines between modules · four variants" board.

- A small ring marks where a bundle leaves each frame. A faint dotted curve
  runs between the rings, leaving each edge square to it.
- The per-kind count sits just outside the first frame's ring.
- In hand, the line is solid and drawn in the accent.
- Bundles join the sibling frames just inside the deepest shared module: two
  submodules, or a submodule and a block standing directly in that module.

**Panel look (2026-12-14): variant A, "Grouped by relation".** It was picked
from the "Relations between modules panel" canvas
(https://claude.ai/artifact/JGdbtrK2ZFtPGNg117f13Q) and replaces the rows and
brackets of `BundleDetails` described below. Each kind is a section under its
word, with every card drawn once and curves between the two sides
(`relation-wires.tsx`, ordered by `sidesOf`). A card pointed at dims the rest.

**Performance.** `--zoom` is written only on React Flow's edge layers. On the
whole canvas it restyled every card on each frame of a zoom. Measured on
ecommerce-dotnet in headless Chrome: 29.5ms mean and 66.7ms p95 per frame,
down to 17.7ms and 16.8ms. A module's edge from far off uses one width for
the whole `modules` detail, not one per zoom, for the same reason.

The variants were weighed in a Design canvas, "Exploration: module relations
& focus" (https://claude.ai/artifact/G23g4SQBw6VMMyufdeHpid):

- **Board A:** Today, A1 one line per kind, A2 one bundle per pair, A3 ports.
- **Board B:** B1 zoom in with stubs, B2 a lens, B3 dim and frame.
- **Board "A2 at scale · ecommerce-dotnet":** the chosen combination, drawn
  from the current scan.

## Decisions

| Topic                  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where                  | The system-model exploration (`ExplorationView`), and so the design doc's Exploration tab, which reuses it. The architecture diagram already draws one hexagon per module and changes nothing here                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Which relations bundle | A drawn relation whose two ends sit in different modules. Each end moves up to the child of the deepest module both share: a sub-module, or the end's own block when that block sits directly in the shared module. A behavior end always moves at least to its block, so `OrderEventsOutbox.Add` and `OrderEventsOutbox` share one bundle. Relations inside one module stay card to card, as today                                                                                                                                                                                                                                         |
| One bundle per         | Pair of ends, either way round (`A ↔ B`), across all kinds. Direction is shown in the sidebar, not on the canvas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| At every zoom          | The same at `all`, `blocks` and `modules` detail. Bundling runs after `graphInDetail` has moved ends to what has not stepped back, so far off it gives module ↔ module bundles. These replace today's one-line-per-kind far zoom                                                                                                                                                                                                                                                                                                                                                                                                            |
| Its line               | One neutral line, `--noesis-diagram-bundle` (gray 6, in theme.ts). It is thicker the more it carries, `2 + 0.8·n`, capped at 10, with the constants in theme.ts. No dash, no animation, no arrowhead                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Its pill               | On the line's middle: one dot in each kind's colour (`EDGE_COLOR`), then that kind's count in its word colour (`EDGE_WORD`). It shows no words. Read out as "23 relations between Orders and WholesaleOrdering"                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Click a bundle         | Selects it: the line turns blue (`--noesis-diagram-highlight`) and the two ends get the selection ring. Each card behind it gets the related ring. Everything else dims to `--noesis-diagram-dimmed` / `--noesis-diagram-edge-dimmed` (the dimming rule). **Nothing is drawn card to card**                                                                                                                                                                                                                                                                                                                                                 |
| Click a card           | As today it is taken in hand, and the details dock shows it. Its own lines inside the module highlight. Of the bundles, those that carry its relations highlight and the rest dim. Its cross-module relations are not drawn                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Sidebar                | The existing `DetailsDock`, only while something is in hand. It is gone when nothing is selected, as today. A bundle's content is a new `BundleDetails` (see below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `BundleDetails`        | **Header:** the two ends as stone chips with the module icon (`KindIcon kind="module"`), joined by ↔, and the count under them. **Groups:** one per direction, "WholesaleOrdering → Orders 23". **Within a group:** a small diagram. Each source element is drawn once as a mini card: `KindIcon` with its pattern, the name, then under it its block (a behavior: "in Order Repository") or its pattern (a block). A bracket fans out to its targets, each reached by an arrow in its kind's colour, dash and arrowhead (`EDGE_ARROW`) with the kind's word above it. Behaviors are pills and blocks are rounded, as the canvas draws them |
| Click a row            | Puts both ends in hand with the selection ring, and keeps the bundle open in the dock. The canvas moves so both are in sight left of the dock: `centreOn` grows to take several ids, keeps the zoom when they fit, and zooms out just enough when they do not. Click a source card to take that element in hand                                                                                                                                                                                                                                                                                                                             |
| Lock: how              | A lock button before a frame's name (frame label, `element-node.tsx`), and "Lock onto module" in the card context menu. Double-click on a frame keeps doing what it does today (`goInto`) — **open question**, see below                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Lock: what             | The view fits the module (`fitView`, padding 120px, max zoom 1.5, `INTO_MS`). Elements outside it dim to `--noesis-diagram-dimmed` and take no clicks. Lines and bundles that touch nothing inside it dim to `--noesis-diagram-edge-dimmed`. The frames round it stay clear, as the dimming rule says of frames round a selection. The locked frame gets a 2px selection border. Pan and zoom stay free, and the zoom detail still applies                                                                                                                                                                                                  |
| Lock: chip             | A small bar at the top centre of the canvas: lock icon, "Locked on **Pricing**", and a light "Unlock · Esc" button                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Escape                 | The first press lets go of what is in hand. The next press unlocks. (`useLetGoOnEscape` runs while either is held.) A click on the canvas lets go of the selection, not the lock                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Lock and the diagram   | The lock is not a step and is not saved: it is how you look at the diagram, like the zoom. Taking the locked module off the diagram unlocks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Colour                 | Nothing new but the bundle's grey. Blue stays the selection's (see the frontend skill, "What colour means on a node")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Trial                  | No flag: the branch is the trial, with bundles always on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

### Open question

Should double-click on a frame lock it, as in the canvas, or keep zooming in
(`goInto`, `use-viewing-from-frame.ts`) as today? The plan keeps today's
behavior and adds the button. If double-click becomes the lock, `goInto`
from a frame is left only on a click of the frame's name.

## Code

- **`features/system-model/exploration-bundles.ts` (new):**
  - `bundlesOf(graph, inDetail)` returns the relations left card to card,
    and the `Bundle[]`. A `Bundle` has an `id` (from the sorted end ids), its
    two `ends`, its `relations` (the `DrawnRelation`s behind it) and
    `counts` by kind.
  - It is a pure function next to `graphInDetail` and is tested the same way
    in `test/exploration-bundles.spec.ts`. Cases: ends in sibling
    sub-modules; a block directly in the shared module; behavior ends
    folding into their block; both directions in one bundle; far detail.
- **`features/system-model/exploration-graph.ts`:** `relatedToBundle(graph,
  bundle)` gives the elements and relations a bundle in hand keeps clear.
  `relatedToAll` also returns the bundles that carry a card's relations.
- **`ui/exploration/bundle-edge.tsx` (new):** a React Flow edge type
  `bundle`, built on `FloatingEdge` (between two frames, or a frame and a
  card), with the pill as its label (`EdgeLabelRenderer`). Clicking the line
  or the pill selects the bundle.
- **`ui/exploration/exploration-edges.ts`:** `bundleEdgeOf(bundle, { highlight,
  zIndex })`, next to `edgeOf`. It uses the same `edgeHeightOver` so a
  bundle is drawn over every card.
- **`ui/exploration/bundle-details.tsx` (new):** the dock content above.
  - It reuses `KindIcon` (`features/design-docs/element-reader.ts`) and the
    relation look from `relation-colors.ts`.
  - The mini diagram is HTML plus small SVG arrows, a component of its own,
    in the system-model domain's language.
  - The design-system skill applies: Mantine wrappers only, and the design
    is approved from the canvas board before it is built.
- **`ui/exploration/exploration-view.tsx`:**
  - New state: `bundleInHand: string | null` (mutually exclusive with
    `selection`), `pairInHand` (a row's two ends), and `locked: string | null`.
  - `edges` builds from `bundlesOf(...)`.
  - The dimming for a bundle in hand and for the lock goes through the
    existing `data-in-hand` / `data-standing` marks, with a `data-locked-out`
    mark on what lies outside.
  - The dock shows `BundleDetails` while a bundle is in hand.
- **`ui/exploration/element-node.tsx`, `card-context-menu.tsx`:** the lock
  button and menu item. Its label is "Lock onto Pricing" or "Unlock Pricing".
- **`ui/exploration/exploration.module.css`:**
  - bundle line and pill
  - `[data-locked-out]`, dimmed with the tokens, `pointer-events: none`
  - the chip
- **`shared/ui/diagram-canvas/centre-on.ts`:** `centreOn(flow, ids, { all:
  true })` fits all the given ids left of the dock.
- **`shared/design-system/theme.ts`:** `--noesis-diagram-bundle` (light and
  dark), plus the bundle width constants.
- **`.agents/skills/frontend/SKILL.md`:** in "The diagrams behave and look
  alike", add that relations across modules are bundled and listed rather
  than drawn, and add the lock.

## Steps

One green commit each:

1. `exploration-bundles.ts` + spec: the lifting and grouping, with no UI.
2. Bundle edge and pill on the canvas: relations that cross a border are
   replaced by bundles, and the far zoom uses them too. Theme token.
3. Bundle in hand: dimming, highlight, Escape and canvas click to let go.
4. `BundleDetails` in the dock: header, directions, the mini diagram.
5. A row in hand: both ends ringed, `centreOn` for several ids.
6. A card in hand highlights the bundles that carry its relations.
7. Lock: button, context menu, fit, `data-locked-out`, chip, Escape order,
   unlock when the module leaves.
8. Frontend skill section updated.

## Verification

- `bun test` with the new spec, plus `exploration-detail.spec.ts` unchanged
  and green.
- Headless Chrome against the dev server (the browser-check memory), on
  ecommerce-dotnet with "Add all":
  - At 100%, 50% and 20% zoom, no card-to-card line crosses a module
    border. The pills match the canvas board, for example Orders ↔
    WholesaleOrdering: 16 invokes, 7 works with.
  - Click that pill: the dock lists 23 relations in one direction group.
    Click a row: both ends are ringed and in sight.
  - Click a card: no new lines appear, and its bundles highlight.
  - Lock Pricing: the view fits it, outside is dimmed and cannot be
    clicked, and the chip shows. Esc lets go of a selection first, then
    unlocks.
  - The design doc's Exploration tab gives the same result.
