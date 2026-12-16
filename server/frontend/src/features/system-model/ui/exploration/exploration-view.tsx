import { Background, ReactFlow, ViewportPortal } from '@xyflow/react';
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChangeMarksContext,
  DesignDocumentContext,
  ElementPanel,
  type OutlineChange,
} from '#/features/design-docs/element-reader.ts';
import { byIdOf } from '#/shared/collections.ts';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { useComputedColorScheme } from '#/shared/design-system/color-scheme.ts';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import '@xyflow/react/dist/base.css';
import { useDevToolsContext } from '#/shared/dev-tools/dev-tools-context.tsx';
import { createStore, useStoreValue } from '#/shared/store.ts';
import { BoxSelect } from '#/shared/ui/diagram-canvas/box-select.tsx';
import { DOT_GRID } from '#/shared/ui/diagram-canvas/canvas-background.ts';
import {
  CANVAS_FLOW,
  useCanvasZoom,
} from '#/shared/ui/diagram-canvas/canvas-flow.ts';
import {
  isElsewhere,
  useLetGoOnEscape,
} from '#/shared/ui/diagram-canvas/canvas-keys.ts';
import {
  selectionAfterClick,
  selectionInBox,
} from '#/shared/ui/diagram-canvas/canvas-selection.ts';
import { centreOn, DOCK_ROOM } from '#/shared/ui/diagram-canvas/centre-on.ts';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';
import { FloatingEdgeView } from '#/shared/ui/diagram-canvas/floating-edge.tsx';
import type { Rect } from '#/shared/ui/diagram-canvas/geometry.ts';
import { useEvenCtrlZoom } from '#/shared/ui/diagram-canvas/use-even-ctrl-zoom.ts';
import { ZoomControls } from '#/shared/ui/zoom-controls.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { callIndexOf, hasCalls } from '../../call-sequence.ts';
import {
  choiceWithin,
  detailAt,
  isFarthest,
  type ElementChoice,
  elementSectionsOf,
  explorationOf,
  type Bundle,
  bundlesOf,
  graphInDetail,
  graphOf,
  groupOf,
  hiddenBy,
  howMuchDrawn,
  kindWordOf,
  MODULES_BELOW,
  neighboursOf,
  NO_SLOTS_HIDDEN,
  NOTHING_CHOSEN,
  pickedAll,
  pickedIn,
  type RelationKind,
  relatedToAll,
  removalOf,
  type SlotGroup,
  slotGroupsOf,
  type SlotsHidden,
  steppingBackOf,
} from '../../system-model-exploration.ts';
import { designOf } from '../../system-model.model.ts';
import { BundleDetails } from './bundle-details.tsx';
import { BundleEdgeView } from './bundle-edge.tsx';
import { CallSequenceModal } from './call-sequence-modal.tsx';
import { CanvasTooltips } from './canvas-tooltips.tsx';
import { CardContextMenu } from './card-context-menu.tsx';
import { ElementNode, type ExplorationNode } from './element-node.tsx';
import {
  bundleEdgeOf,
  depthsOf,
  edgeHeightOver,
  edgeOf,
} from './exploration-edges.ts';
import { recallChoice, rememberChoice } from './exploration-memory.ts';
import { ExplorationPicker } from './exploration-picker.tsx';
import {
  type ExplorationReading,
  ExplorationReadingContext,
  ExplorationSelectionContext,
  holdersOf,
  pathTo,
  type SelectionReading,
} from './exploration-reading.ts';
import {
  type DiagramStep,
  type DiagramSteps,
  recallSteps,
  rememberSteps,
} from './exploration-steps.ts';
import {
  ENTRY_ANIMATION,
  FIT_UNDER_CORNER,
  focusOn,
  RAISED_Z,
} from './exploration-timing.ts';
import { type Drawing, ExplorationToolbar } from './exploration-toolbar.tsx';
import { FindElement } from './find-element.tsx';
import {
  FAR_NAME_SCALE,
  MODULE_NAME_SCALE,
  MODULE_TOP,
} from './layout-exploration.ts';
import { type CanvasPoint } from './place-locally.ts';
import { QuickAdd, type QuickAddSpot } from './quick-add.tsx';
import { ShortcutLegend } from './shortcut-legend.tsx';
import { DiagramThemeContext } from './themes/diagram-theme-context.ts';
import { useDiagramTheme } from './themes/use-diagram-theme.ts';
import { usePlacement } from './use-placement.ts';
import { VisibilityPanel } from './visibility-panel.tsx';
import classes from './exploration.module.css';

/*
 * The scanned model drawn as a diagram: its elements as cards, the relations
 * the scan holds between them as edges, and containment as cards inside
 * cards. The reader picks what is drawn; the layout
 * places it, and the reader may drag a card on from there until the next
 * auto-place puts everything back. A card chosen is read in a panel on the
 * canvas, its relations and what they join it to marked on the diagram;
 * hovered, a card says what its element is, as the model's tooltips do.
 */

const NODE_TYPES = { element: ElementNode };

const EDGE_TYPES = { relation: FloatingEdgeView, bundle: BundleEdgeView };

/** How many steps the diagram keeps to go back through. */
const STEPS = 100;

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((each) => b.has(each));

const NONE: ReadonlySet<string> = new Set();

const sameChoice = (a: ElementChoice, b: ElementChoice) =>
  sameSet(a.shown, b.shown) &&
  sameSet(a.picks.added, b.picks.added) &&
  sameSet(a.picks.removed, b.picks.removed) &&
  sameSet(a.picks.bySlot ?? NONE, b.picks.bySlot ?? NONE);

const sameSlotsHidden = (a: SlotsHidden, b: SlotsHidden) =>
  sameSet(a.state, b.state) && sameSet(a.signature, b.signature);

/** What a relation joins the selection to, with nothing in hand. */
const NOTHING_RELATED: ReturnType<typeof relatedToAll> = {
  relations: new Set(),
  elements: new Set(),
};

/**
 * Where a box may be drawn with Shift held, to take cards in hand: from the
 * empty canvas, or from a frame's own room — never from a card, which is
 * dragged, or from a control on a frame.
 */
const startsBox = (target: Element) => {
  if (target.closest('.react-flow__pane') === null) return false;
  const node = target.closest('.react-flow__node');
  if (node === null) return true;
  return (
    node.querySelector('[data-part="container"]') !== null &&
    target.closest('button, .nodrag') === null
  );
};

/** How long going into a card from further off takes. */
const INTO_MS = 400;

/** How large the stylesheet draws names from further off, and a module's among them: what the layout left room for. */
const NAME_SCALES = {
  '--far-name-scale': FAR_NAME_SCALE,
  '--module-name-scale': MODULE_NAME_SCALE,
  '--module-top': MODULE_TOP,
} as CSSProperties;

export interface ExplorationViewProps {
  model: SystemModel;
  /**
   * Whose diagram this is: its steps are kept under it. The scan's own id
   * unless given, so each scan is placed afresh.
   */
  diagramId?: string;
  /**
   * What the diagram opens on when it has no steps kept. Absent, it opens on
   * what the reader last chose in any scan's diagram, and keeps their choice
   * for the next; given, it keeps nothing apart from its steps.
   */
  opensOn?: ElementChoice;
  /**
   * The design drawn among the model, when it is one: its cards say what it
   * does to them, and an element it speaks of is read from it.
   */
  design?: ExploredDesign;
  /** What stands in the canvas's top left corner, over what opens there. */
  corner?: ReactNode;
  /** It takes another diagram's place on the canvas, so it comes in whole as its cards land (ENTRY_ANIMATION). */
  arriving?: boolean;
}

/** A design document drawn among the model it changes. */
interface ExploredDesign {
  /** The design, read among the model: what it leaves unsaid of an element it names, carried unmarked. */
  document: DesignDocumentInput;
  /** What it does to each element it names. */
  changes: ReadonlyMap<string, OutlineChange>;
  /** The elements it speaks of, read from it rather than from the model. */
  designed: ReadonlySet<string>;
}

const NO_CHANGES: ReadonlyMap<string, OutlineChange> = new Map();

export function ExplorationView({
  model,
  diagramId = model.id,
  opensOn,
  design,
  corner,
  arriving = false,
}: ExplorationViewProps) {
  const fitting = corner === undefined ? FIT : FIT_UNDER_CORNER;
  const {
    features: { animateEdgesWhileDragging },
  } = useDevToolsContext();
  const exploration = useMemo(() => explorationOf(model), [model]);
  // The card whose calls are read as a sequence, over the canvas.
  const [sequenceFrom, setSequenceFrom] = useState<string | null>(null);
  const neighbours = useMemo(() => neighboursOf(exploration), [exploration]);
  const elementsById = useMemo(
    () => byIdOf(exploration.elements),
    [exploration],
  );
  const calls = useMemo(
    () => callIndexOf(exploration.edges.invokes, elementsById),
    [exploration, elementsById],
  );
  const sections = useMemo(() => elementSectionsOf(exploration), [exploration]);
  // Nothing is drawn until the reader picks it; a scan since forgets what
  // it no longer finds.
  // The steps this model's diagram took, kept on this machine, and the one
  // it was left at, which it opens at again, unplaced.
  const [opened] = useState(() => recallSteps(diagramId, elementsById));
  const opening = opened?.list[opened.at] ?? null;
  const [stored, setChoice] = useState<ElementChoice>(
    () => opening?.choice ?? opensOn ?? recallChoice(),
  );
  const choice = useMemo(
    () => choiceWithin(stored, exploration),
    [stored, exploration],
  );
  const keepsChoice = opensOn === undefined;
  useEffect(() => {
    if (keepsChoice) rememberChoice(choice);
  }, [choice, keepsChoice]);
  const { picks } = choice;
  const hidden = useMemo(
    () => hiddenBy(choice, exploration),
    [choice, exploration],
  );
  // Kinds out of sight: still on the diagram, in their places, not shown.
  const [veiled, setVeiled] = useState<ReadonlySet<string>>(() => new Set());
  const [seeing, setSeeing] = useState(false);
  const [relations, setRelations] = useState<ReadonlySet<RelationKind>>(
    () =>
      opening?.relations ??
      new Set([
        'contains',
        'state',
        'collaborator',
        'input',
        'output',
        'invokes',
        'performs',
      ]),
  );
  const [drawing, setDrawing] = useState<Drawing>({
    // How the edges were drawn when the diagram was left, as it is restored.
    orthogonal: opened?.edges?.orthogonal ?? true,
    animated: opened?.edges?.animated ?? true,
  });
  const { orthogonal, animated } = drawing;
  // Chosen on the Dev Tools page; the exploration only draws in it.
  const theme = useDiagramTheme();
  // The groups of slots the reader hid, card by card.
  const [slotsHidden, setSlotsHidden] = useState<SlotsHidden>(
    () => opening?.slotsHidden ?? NO_SLOTS_HIDDEN,
  );
  const graph = useMemo(() => {
    const drawing = graphOf(exploration, {
      hidden,
      relations,
      picks,
      slotsHidden,
    });
    return {
      ...drawing,
      sequenced: new Set(
        drawing.elements
          .filter(({ id }) => hasCalls(calls, id))
          .map(({ id }) => id),
      ),
    };
  }, [exploration, hidden, relations, picks, slotsHidden, calls]);
  const slotGroups = useMemo(
    () => slotGroupsOf(exploration, graph.elements, relations),
    [exploration, graph, relations],
  );

  // In hand, in the order taken; the last is the one the panel reads. One
  // of them dragged, the rest go with it (use-placement.ts).
  const [selection, setSelection] = useState<readonly string[]>([]);
  // A bundle taken in hand, in place of cards: never both.
  const [bundleInHand, setBundleInHand] = useState<string | null>(null);
  // What was just added, to be brought into view once it has landed
  // (bringIn, below). What the reader added by name — from the picker, or
  // the canvas's own menu — is gone to, always: put in the middle of the
  // view, wherever it landed. A placing itself leaves the view where it is.
  const focusAfter = useRef<{
    ids: readonly string[];
    from: string | null;
    centred: boolean;
  } | null>(null);
  const {
    nodes,
    placements,
    moves,
    onNodesChange,
    placing,
    failure,
    autoPlace,
    placeBeside,
    arrange,
    gliding,
    restore,
    edits,
    onNodeDragStart,
    onNodeDrag,
    onNodeDragStop,
    held: dragged,
    dragging,
    raised,
    outline,
    flow,
    setFlow,
  } = usePlacement(graph, opening, selection, fitting);
  const zoom = useCanvasZoom(flow, fitting);
  // No relation is drawn before the canvas is fitted to the first cards:
  // which are, and how, goes by how far off they are looked at from, and all
  // would be drawn close up first for nothing. Fitting is a move; where none
  // was needed, the canvas has started (onInit).
  const [fitted, setFitted] = useState(false);
  // Where a point of the page is on the canvas, once the canvas is there.
  const toCanvas = useMemo(
    () => (flow === null ? null : flow.screenToFlowPosition),
    [flow],
  );

  // Every step the diagram took — what is drawn, and where each card
  // stands — once its cards have landed or been moved by hand, to go back
  // through and forward again.
  const steps = useRef<DiagramSteps>(opened ?? { list: [], at: -1 });
  const [stepAt, setStepAt] = useState({
    at: opened?.at ?? -1,
    count: opened?.list.length ?? 0,
  });
  const now = useRef({ stored, relations, slotsHidden, nodes });
  useLayoutEffect(() => {
    now.current = { stored, relations, slotsHidden, nodes };
  });
  // The step a move back or forward lands on is that step, not a new one;
  // so is the one the diagram opens at.
  const stepping = useRef(opening !== null);
  useEffect(() => {
    if (placements === 0) return;
    if (stepping.current) {
      stepping.current = false;
      return;
    }
    const {
      stored: choiceNow,
      relations: drawnRelations,
      slotsHidden: hiddenNow,
    } = now.current;
    const step: DiagramStep = {
      choice: choiceNow,
      relations: drawnRelations,
      slotsHidden: hiddenNow,
      nodes: now.current.nodes.filter(({ data }) => !data.leaving),
    };
    const held = steps.current;
    const list = [...held.list.slice(0, held.at + 1), step].slice(-STEPS);
    steps.current = { ...held, list, at: list.length - 1 };
    setStepAt({ at: list.length - 1, count: list.length });
    rememberSteps(diagramId, steps.current);
  }, [placements, edits, diagramId]);
  const goTo = useCallback(
    (by: -1 | 1) => {
      const held = steps.current;
      const step = held.list[held.at + by];
      if (step === undefined) return;
      steps.current = { ...held, at: held.at + by };
      setStepAt({ at: held.at + by, count: held.list.length });
      rememberSteps(diagramId, steps.current);
      const {
        stored: choiceNow,
        relations: drawnRelations,
        slotsHidden: hiddenNow,
      } = now.current;
      const changes =
        !sameChoice(step.choice, choiceNow) ||
        !sameSet(step.relations, drawnRelations) ||
        !sameSlotsHidden(step.slotsHidden, hiddenNow);
      stepping.current = true;
      restore(step.nodes, changes);
      if (!changes) return;
      setChoice(step.choice);
      setRelations(step.relations);
      setSlotsHidden(step.slotsHidden);
    },
    [restore, diagramId],
  );
  // How the edges are drawn, kept with the steps, so a reload draws them so.
  useEffect(() => {
    steps.current = { ...steps.current, edges: { orthogonal, animated } };
    rememberSteps(diagramId, steps.current);
  }, [orthogonal, animated, diagramId]);
  const undo = useCallback(() => goTo(-1), [goTo]);
  const redo = useCallback(() => goTo(1), [goTo]);
  // Ctrl+Z, or Cmd+Z on a Mac, goes back a step; with Shift, or Ctrl+Y,
  // forward again. In a field they are the field's.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (isElsewhere(event.target)) return;
      const key = event.key.toLowerCase();
      const back = key === 'z' && !event.shiftKey;
      const forward = (key === 'z' && event.shiftKey) || key === 'y';
      if (!back && !forward) return;
      event.preventDefault();
      if (back) undo();
      else redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);
  // A card of a kind out of sight is still laid out, only not drawn; its
  // edges go with it. A card dragged as it is goes over every other,
  // whichever frame it is in, and what it holds over it in turn: raised as a
  // node, not on the page, so the canvas raises what is inside with it.
  const visibleNodes = useMemo<ExplorationNode[]>(
    () =>
      veiled.size === 0 && raised === null
        ? nodes
        : nodes.map((node) =>
            veiled.has(groupOf(node.data.placed.element))
              ? { ...node, hidden: true }
              : node.id === raised
                ? { ...node, zIndex: RAISED_Z }
                : node,
          ),
    [nodes, veiled, raised],
  );
  // How much is seen from as far off as the diagram is looked at
  // (exploration-detail.ts). Crossing from one detail to the next is kept
  // cheap: the page goes by an attribute and the marks each card already
  // carries, and only the relations are drawn anew — no card is.
  // Read from the zoom as one of three words, so the view is drawn again
  // only as the zoom crosses from one to the next, not with every turn of
  // the wheel.
  const detail = useStoreValue(zoom.level, detailAt);
  const farthest = useStoreValue(zoom.level, isFarthest);
  const detailNow = useRef(detail);
  useLayoutEffect(() => {
    detailNow.current = detail;
  });
  // With modules alone left in sight, what is drawn inside a frame is not
  // moved: from that far, a drag is meant for the frame. A module inside
  // another is itself such a frame, and is moved as one from any distance.
  // The press is kept from the canvas before it reaches the card, so the
  // card itself is told nothing. While the blocks are still seen, each is
  // moved as it is from close up: what is in sight is the reader's to move.
  useEffect(() => {
    const room = canvas.current;
    if (room === null || detail !== 'modules') return;
    const hold = (event: Event) => {
      const nested =
        event.target instanceof Element
          ? event.target.closest('[data-nested]')
          : null;
      if (nested === null || nested.getAttribute('data-kind') === 'module')
        return;
      event.stopPropagation();
    };
    room.addEventListener('mousedown', hold, true);
    room.addEventListener('touchstart', hold, true);
    return () => {
      room.removeEventListener('mousedown', hold, true);
      room.removeEventListener('touchstart', hold, true);
    };
  }, [detail]);
  const scheme = useComputedColorScheme('light');
  const document = useMemo(() => designOf(model), [model]);
  const selected = selection.at(-1) ?? null;
  const inHandSet = useMemo(() => new Set(selection), [selection]);
  // A card clicked is taken in hand, as on every canvas.
  // The card last gone into from further off, and when: the second click
  // of a double click on its name lands once it is closer, and is not a
  // click to take it in hand.
  const wentInto = useRef<{ id: string; at: number } | null>(null);
  const select = useCallback((id: string, adding: boolean) => {
    const into = wentInto.current;
    if (!adding && into?.id === id && performance.now() - into.at < INTO_MS)
      return;
    setBundleInHand(null);
    setSelection((held) => selectionAfterClick(held, id, adding));
  }, []);
  const letGo = useCallback(() => {
    setSelection([]);
    setBundleInHand(null);
  }, []);
  // A link in the details panel: read alone and, drawn, in the middle of
  // the canvas, as on every diagram.
  const readFromPanel = useCallback(
    (id: string) => {
      setBundleInHand(null);
      setSelection([id]);
      if (flow !== null) centreOn(flow, [id]);
    },
    [flow],
  );
  const [picking, setPicking] = useState(false);
  // A right click on the empty canvas: where the menu opens, and where on
  // the diagram what is picked from it goes.
  const [quick, setQuick] = useState<{
    spot: QuickAddSpot;
    /** Where on the diagram; nowhere yet on a canvas with nothing drawn. */
    at: CanvasPoint | null;
  } | null>(null);
  const canvas = useRef<HTMLElement>(null);
  // Ctrl and the wheel zoom as gently as on every diagram.
  useEvenCtrlZoom(canvas);
  // The zoom as a CSS variable on the edge layers alone — their lines,
  // ports and pills keep their size on the screen with it
  // (exploration.module.css) — written as the canvas moves and drawing
  // nothing again. Not on the canvas: a variable there would style every
  // card anew on every frame of a zoom.
  // The layers, found again only as the edges change, not on each frame.
  const zoomLayers = useRef<HTMLElement[]>([]);
  const writeZoom = useCallback(() => {
    const value = String(zoom.level.get());
    for (const layer of zoomLayers.current)
      layer.style.setProperty('--zoom', value);
  }, [zoom.level]);
  useEffect(() => zoom.level.subscribe(writeZoom), [zoom.level, writeZoom]);
  // Space opens the picker from anywhere but a field, a control of its own
  // outside the canvas, or the picker itself.
  const pickable = exploration.elements.length > 0;
  useEffect(() => {
    if (!pickable || picking) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const { target } = event;
      if (isElsewhere(target)) return;
      const onCanvas =
        target instanceof Node && canvas.current?.contains(target) === true;
      if (target !== globalThis.document.body && !onCanvas) return;
      event.preventDefault();
      setPicking(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickable, picking]);
  // Ctrl+F, or Cmd+F on a Mac, opens the search for an element from
  // anywhere on the page but a field or a dialog, in place of the browser's.
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    if (!pickable || finding) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'f') return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      if (isElsewhere(event.target)) return;
      event.preventDefault();
      setFinding(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickable, finding]);
  // From further off less is seen, and the relations run between what is
  // (exploration-detail.ts); the cards stay placed as the whole graph is.
  const inDetail = useMemo(() => graphInDetail(graph, detail), [graph, detail]);
  const steppingBack = useMemo(() => steppingBackOf(graph), [graph]);
  // Across a module's border, one line for each pair of modules
  // (exploration-bundles.ts).
  const bundled = useMemo(() => bundlesOf(graph, inDetail), [graph, inDetail]);
  const bundleHeld = useMemo(
    () => bundled.bundles.find(({ id }) => id === bundleInHand) ?? null,
    [bundled, bundleInHand],
  );
  const related = useMemo(() => {
    // A bundle in hand: its two ends, and the cards of each relation it carries.
    if (bundleHeld !== null)
      return {
        relations: new Set<string>(),
        elements: new Set(
          bundleHeld.relations.flatMap(({ source, target }) => [
            source,
            target,
          ]),
        ),
      };
    // With nothing in hand, the same from any distance.
    return selection.length === 0
      ? NOTHING_RELATED
      : relatedToAll({ ...graph, relations: inDetail.relations }, selection);
  }, [graph, inDetail, selection, bundleHeld]);
  // Read in the panel only when it is the one card in hand; several are
  // only marked on the diagram.
  const inHand = useMemo(
    () =>
      selection.length === 1
        ? (exploration.elements.find(({ id }) => id === selected) ?? null)
        : null,
    [exploration, selection, selected],
  );
  // The panel a lone card is read in, minimized: it shrinks into its corner,
  // where a button opens it again, as does another card taken in hand.
  const { folded, fold, unfold } = useDetailsFold(inHand?.id ?? bundleInHand);
  const drawn = useMemo(
    () => new Set(graph.elements.map(({ id }) => id)),
    [graph],
  );
  const isShown = useCallback((id: string) => drawn.has(id), [drawn]);
  // On the diagram, as a card or as badges only: what a card's menu need
  // not offer to bring in. The picker offers a type drawn as badges only,
  // to bring out as a card of its own.
  const present = useMemo(
    () => new Set([...drawn, ...graph.folded]),
    [drawn, graph.folded],
  );
  // However an element is put on the diagram — the picker, the canvas's own
  // menu, a card's — a behavior brings the block it is on with it.
  const onShowAll = useCallback(
    (ids: readonly string[], shown: boolean, bySlot = false) =>
      setChoice((current) => {
        const kept = choiceWithin(current, exploration);
        return {
          ...kept,
          picks: shown
            ? pickedIn(kept.picks, ids, elementsById, bySlot)
            : pickedAll(kept.picks, ids, false),
        };
      }),
    [exploration, elementsById],
  );
  // What the model holds inside each element, all the way down.
  const insideOf = useMemo(() => {
    const kids = new Map<string, string[]>();
    for (const { id, container } of exploration.elements)
      if (container !== null)
        kids.set(container, [...(kids.get(container) ?? []), id]);
    const all = (id: string): string[] =>
      (kids.get(id) ?? []).flatMap((kid) => [kid, ...all(kid)]);
    return all;
  }, [exploration]);
  // How much of each element is drawn, with all the model holds inside it:
  // what its tick in the picker says, and where a click on it goes next
  // (onPick).
  const shown = useMemo(
    () => howMuchDrawn(exploration, drawn),
    [exploration, drawn],
  );
  const shownOf = useCallback((id: string) => shown.get(id) ?? false, [shown]);
  // What was just added — from a card's menu, the picker or the canvas's own
  // menu — with the card it came from, if any: in hand at once, and, once the
  // cards have landed and settled where they go, brought into view — unless
  // all are in sight already, the panel not over a lone one.
  const bringIn = useCallback(
    (ids: readonly string[], from: string | null = null, centred = false) => {
      const added = ids.filter((id) => !drawn.has(id));
      if (added.length === 0) return;
      focusAfter.current = { ids: added, from, centred };
      setSelection(added);
    },
    [drawn],
  );
  // These cards put in the middle of the view, gently: as close as they are
  // looked at from, or at their own size from where they would be out of
  // sight (exploration-detail.ts) — and from further off only when they do
  // not fit the view from that close.
  const showInMiddle = useCallback(
    (ids: readonly string[]) => {
      if (flow === null) return;
      void flow.fitView({
        nodes: ids.map((id) => ({ id })),
        padding: '64px',
        maxZoom: detailAt(flow.getZoom()) === 'all' ? flow.getZoom() : 1,
        duration: INTO_MS,
      });
    },
    [flow],
  );
  // These cards brought into view, unless all are in sight already, the
  // panel a lone one is read in not over it.
  const showInSight = useCallback(
    (ids: readonly string[], alone: boolean) => {
      if (flow === null) return;
      const box = canvas.current?.getBoundingClientRect();
      const bounds = flow.getNodesBounds([...ids]);
      const start = flow.flowToScreenPosition(bounds);
      const end = flow.flowToScreenPosition({
        x: bounds.x + bounds.width,
        y: bounds.y + bounds.height,
      });
      const inSight =
        box !== undefined &&
        start.x >= box.left &&
        start.y >= box.top &&
        end.x <= box.right - (alone ? DOCK_ROOM : 0) &&
        end.y <= box.bottom;
      if (inSight) return;
      void flow.fitView({
        ...focusOn(alone),
        nodes: ids.map((id) => ({ id })),
      });
    },
    [flow],
  );
  useEffect(() => {
    const focus = focusAfter.current;
    if (focus === null || gliding || flow === null) return;
    const ids =
      focus.from === null ? [...focus.ids] : [focus.from, ...focus.ids];
    const landed = new Set(nodes.map(({ id }) => id));
    if (!ids.every((id) => landed.has(id))) return;
    focusAfter.current = null;
    if (focus.centred) showInMiddle(ids);
    else showInSight(ids, focus.ids.length === 1);
  }, [gliding, nodes, flow, showInSight, showInMiddle]);
  // A card already drawn, gone to from elsewhere — a badge naming its type:
  // in hand alone, and in sight.
  const goToCard = useCallback(
    (id: string) => {
      setSelection([id]);
      showInSight([id], true);
    },
    [showInSight],
  );
  // From further off a card is gone into, its name clicked or its frame
  // double-clicked: put in the middle of the canvas and brought closer.
  // With only modules left, as close as shows the whole of it, filling the
  // canvas across or down — and never so far off that what it holds is
  // still stepped back; while blocks are still read, at its own size.
  const goInto = useCallback(
    (id: string) => {
      const now = performance.now();
      const into = wentInto.current;
      // The second click of a double click: the first is on its way there,
      // and the detail it is seen in may have changed under it since.
      if (into?.id === id && now - into.at < INTO_MS) return true;
      if (detailNow.current === 'all' || flow === null) return false;
      wentInto.current = { id, at: now };
      if (detailNow.current === 'modules') {
        void flow.fitView({
          nodes: [{ id }],
          padding: '24px',
          duration: INTO_MS,
          minZoom: MODULES_BELOW,
        });
        return true;
      }
      const { x, y, width, height } = flow.getNodesBounds([id]);
      void flow.setCenter(x + width / 2, y + height / 2, {
        zoom: 1,
        duration: INTO_MS,
      });
      return true;
    },
    [flow],
  );
  // A row of the picker, clicked again and again: the element alone, then
  // it and all inside it, then none of them.
  const onPick = useCallback(
    (id: string) => {
      const inside = insideOf(id);
      if (!drawn.has(id)) {
        onShowAll([id], true);
        bringIn([id], null, true);
      } else if (inside.some((each) => !drawn.has(each))) {
        onShowAll([id, ...inside], true);
        bringIn(inside, id, true);
      } else onShowAll([id, ...inside], false);
    },
    [insideOf, drawn, onShowAll, bringIn],
  );
  /**
   * Takes these off the diagram from a card, and all drawn inside them, and
   * lets go of what went.
   */
  const remove = useCallback(
    (ids: readonly string[], from: string) => {
      const gone = removalOf(graph, ids);
      // What stays stands where it is; the container a group leaves keeps
      // its size and its cards their places.
      placeBeside(from);
      onShowAll(gone, false);
      setSelection((held) => held.filter((id) => !gone.includes(id)));
    },
    [graph, placeBeside, onShowAll],
  );
  // Where each card stands to the selection, read by each for itself
  // (exploration-reading.ts): a click draws again only the cards it changes.
  // A behavior's block is joined to it, as what exposes it: drawn as
  // related, dashed, rather than as a frame on the way to it.
  const selectionRead = useMemo<SelectionReading>(() => {
    if (bundleHeld !== null) {
      const ends = new Set(bundleHeld.ends);
      return {
        selected: ends,
        related: related.elements,
        path: pathTo(new Set([...ends, ...related.elements]), elementsById),
      };
    }
    const holders = holdersOf(inHandSet, elementsById);
    const path = pathTo(inHandSet, elementsById);
    return {
      selected: inHandSet,
      related: new Set([...related.elements, ...holders]),
      path: new Set([...path].filter((id) => !holders.has(id))),
    };
  }, [inHandSet, related, elementsById, bundleHeld]);
  const [selectionStore] = useState(() => createStore(selectionRead));
  useLayoutEffect(
    () => selectionStore.set(selectionRead),
    [selectionStore, selectionRead],
  );
  const reading = useMemo<ExplorationReading>(
    () => ({
      badges: graph.badges,
      changes: design?.changes ?? NO_CHANGES,
      noOutput: graph.noOutput,
      stepping: steppingBack,
      slots: exploration.slots,
      onGoTo: goToCard,
      onInto: goInto,
      onSelect: select,
      onLetGo: () => {
        letGo();
        setQuick(null);
      },
      drawn: present,
      neighbours,
      elements: elementsById,
      onShow: (
        ids: readonly string[],
        shown: boolean,
        from: string,
        thenArrange = false,
        at?: CanvasPoint,
        bySlot = false,
      ) => {
        if (!shown) return remove(ids, from);
        placeBeside(at ?? from, thenArrange ? [from] : []);
        onShowAll(ids, shown, bySlot);
        bringIn(ids, from);
      },
      // Input and output are drawn as one, as the Visibility panel has them.
      onDraw: (relation) =>
        setRelations((current) => {
          const both: readonly RelationKind[] =
            relation === 'input' || relation === 'output'
              ? ['input', 'output']
              : [relation];
          return both.every((each) => current.has(each))
            ? current
            : new Set([...current, ...both]);
        }),
      onArrange: arrange,
      slotGroups,
      slotsHidden,
      // A card's own slots shown or hidden: it is sized anew where it
      // stands, and the rest make way or stay (Reorder diagram is the
      // reader's to ask for).
      onToggleSlots: (id: string, group: SlotGroup) => {
        placeBeside(id, [], true);
        setSlotsHidden((now) => {
          const cards = new Set(now[group]);
          if (!cards.delete(id)) cards.add(id);
          return { ...now, [group]: cards };
        });
      },
      calls,
      onSequence: setSequenceFrom,
    }),
    [
      calls,
      graph.badges,
      design?.changes,
      graph.noOutput,
      steppingBack,
      exploration.slots,
      goToCard,
      goInto,
      select,
      letGo,
      present,
      neighbours,
      elementsById,
      remove,
      placeBeside,
      onShowAll,
      bringIn,
      arrange,
      slotGroups,
      slotsHidden,
    ],
  );
  // Ctrl+A, or Cmd+A on a Mac, takes every card in sight in hand, from the
  // page or the canvas; in a field or the picker it is theirs, as Space is.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'a') return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
        return;
      const { target } = event;
      if (isElsewhere(target)) return;
      const onCanvas =
        target instanceof Node && canvas.current?.contains(target) === true;
      if (target !== globalThis.document.body && !onCanvas) return;
      const inSight = graph.elements
        .filter(
          (element) =>
            !veiled.has(groupOf(element)) &&
            !inDetail.steppedBack.has(element.id),
        )
        .map(({ id }) => id);
      if (inSight.length === 0) return;
      event.preventDefault();
      setSelection(inSight);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [graph, veiled, inDetail]);
  // A box drawn with Shift held takes in hand the cards and frames in sight
  // it touches — all but a frame it is drawn inside — in place of what was
  // in hand.
  const selectBox = useCallback(
    (box: Rect) => {
      if (flow === null) return;
      const from = flow.screenToFlowPosition({ x: box.x, y: box.y });
      const to = flow.screenToFlowPosition({
        x: box.x + box.width,
        y: box.y + box.height,
      });
      const cards = now.current.nodes.flatMap((node) => {
        const { placed, leaving } = node.data;
        const at = flow.getInternalNode(node.id)?.internals.positionAbsolute;
        if (leaving === true || at === undefined) return [];
        if (
          veiled.has(groupOf(placed.element)) ||
          inDetail.steppedBack.has(node.id)
        )
          return [];
        return [
          {
            id: node.id,
            holds: placed.holds,
            rect: {
              ...at,
              width: node.measured?.width ?? node.width ?? placed.width,
              height: node.measured?.height ?? node.height ?? placed.height,
            },
          },
        ];
      });
      setSelection(
        selectionInBox(
          { ...from, width: to.x - from.x, height: to.y - from.y },
          cards,
        ),
      );
    },
    [flow, veiled, inDetail],
  );
  // Escape lets go of the cards in hand, as on every diagram.
  useLetGoOnEscape(selection.length > 0 || bundleInHand !== null, letGo);
  // Delete or Backspace takes every card in hand off the diagram, as their
  // crosses do.
  useEffect(() => {
    if (selection.length === 0) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (isElsewhere(event.target)) return;
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      const held = selection.filter((id) => drawn.has(id));
      const [first] = held;
      if (first === undefined) return;
      event.preventDefault();
      remove(held, first);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection, drawn, remove, letGo]);
  // How deep each card stands, so every edge is drawn over every card,
  // however deep (exploration-edges.ts).
  const depthOf = useMemo(() => depthsOf(graph.elements), [graph]);
  const deepest = useMemo(() => Math.max(0, ...depthOf.values()), [depthOf]);
  const edges = useMemo(() => {
    const own = ({ id }: { id: string }) => related.relations.has(id);
    const holding = selection.length > 0 || bundleHeld !== null;
    // The selection's relations last, so drawn over the rest: every edge
    // stands as high as the next (exploration-edges.ts).
    const relations = !holding
      ? bundled.relations
      : [
          ...bundled.relations.filter((each) => !own(each)),
          ...bundled.relations.filter(own),
        ];
    const lines = relations.map((relation) =>
      edgeOf(relation, {
        orthogonal,
        animated,
        worded: detail === 'all',
        highlight: !holding
          ? undefined
          : own(relation)
            ? 'highlighted'
            : 'faded',
        zIndex: edgeHeightOver(relation, depthOf, deepest),
      }),
    );
    // A bundle stands out in hand, or carrying a relation of a card in hand.
    const carries = (bundle: Bundle) =>
      bundle.id === bundleHeld?.id ||
      bundle.relations.some(
        ({ source, target }) => inHandSet.has(source) || inHandSet.has(target),
      );
    const nameOf = (id: string) => elementsById.get(id)?.name ?? id;
    const bundles = bundled.bundles.map((bundle) =>
      bundleEdgeOf(bundle, {
        highlight: !holding
          ? undefined
          : carries(bundle)
            ? 'highlighted'
            : 'faded',
        zIndex: edgeHeightOver(
          { source: bundle.ends[0], target: bundle.ends[1] },
          depthOf,
          deepest,
        ),
        name: `${bundle.relations.length} ${
          bundle.relations.length === 1 ? 'relation' : 'relations'
        } between ${nameOf(bundle.ends[0])} and ${nameOf(bundle.ends[1])}`,
        onSelect: () => {
          setSelection([]);
          setBundleInHand(bundle.id);
        },
      }),
    );
    return [...lines, ...bundles];
  }, [
    detail,
    bundled,
    bundleHeld,
    inHandSet,
    elementsById,
    orthogonal,
    animated,
    selection,
    related,
    depthOf,
    deepest,
  ]);

  // The edge layers come with the first edges, and the pills' with the first pill.
  useEffect(() => {
    zoomLayers.current = [
      ...(canvas.current?.querySelectorAll<HTMLElement>(
        '.react-flow__edges, .react-flow__edgelabel-renderer',
      ) ?? []),
    ];
    writeZoom();
  }, [edges, writeZoom]);

  /*
   * What lies round the canvas is made once for what it shows, so a card
   * dragged, which draws the view again on each move, draws none of it.
   */
  // A design drawn among the model, drawn as it opened: what the model was
  // brought in round it goes, and what of it was taken off comes back. A
  // step like any other, so Undo brings the rest back.
  const onlyDesign = useMemo(() => {
    if (design === undefined || opensOn === undefined) return undefined;
    const designAlone = choiceWithin(opensOn, exploration);
    return {
      drawn: sameChoice(choice, designAlone),
      onShow: () => {
        setChoice(designAlone);
        setSelection([]);
      },
    };
  }, [design, opensOn, exploration, choice]);
  // An element found: drawn already, in hand in the middle of the canvas, as
  // a link in the details panel does; else put on the diagram, which takes
  // it in hand and brings it to the middle.
  const find = useMemo(
    () => (
      <FindElement
        opened={finding}
        onOpened={setFinding}
        document={document}
        isDrawn={isShown}
        onFind={(id) => {
          if (drawn.has(id)) return readFromPanel(id);
          onShowAll([id], true);
          bringIn([id], null, true);
        }}
      />
    ),
    [finding, document, isShown, drawn, readFromPanel, onShowAll, bringIn],
  );
  const toolbar = useMemo(
    () => (
      <ExplorationToolbar
        canUndo={stepAt.at > 0}
        canRedo={stepAt.at < stepAt.count - 1}
        onUndo={undo}
        onRedo={redo}
        visibility={seeing}
        onVisibility={setSeeing}
        veiledCount={veiled.size}
        drawing={drawing}
        onDrawing={setDrawing}
        onAutoPlace={autoPlace}
        onlyDesign={onlyDesign}
        find={find}
      >
        <ZoomControls quiet {...zoom.controls} />
      </ExplorationToolbar>
    ),
    [
      stepAt,
      undo,
      redo,
      seeing,
      veiled,
      drawing,
      autoPlace,
      onlyDesign,
      find,
      zoom,
    ],
  );
  const selectionPanel = useMemo(
    () =>
      bundleHeld !== null ? (
        <DetailsDock
          folded={folded}
          onUnfold={unfold}
          wide
          subject={`the relations between ${elementsById.get(bundleHeld.ends[0])?.name} and ${elementsById.get(bundleHeld.ends[1])?.name}`}
        >
          <BundleDetails
            key={bundleHeld.id}
            bundle={bundleHeld}
            elements={elementsById}
            onSelectElement={readFromPanel}
            onMinimize={fold}
          />
        </DetailsDock>
      ) : inHand === null ? null : (
        <DetailsDock folded={folded} onUnfold={unfold} subject={inHand.name}>
          <InHandPanel
            key={inHand.id}
            id={inHand.id}
            model={document}
            design={design}
            eyebrow={kindWordOf(inHand)}
            title={inHand.name}
            onSelectElement={readFromPanel}
            onMinimize={fold}
          />
        </DetailsDock>
      ),
    [
      bundleHeld,
      elementsById,
      inHand,
      document,
      design,
      readFromPanel,
      folded,
      fold,
      unfold,
    ],
  );
  const addAll = useCallback(() => {
    const all = exploration.elements.map(({ id }) => id);
    onShowAll(all, true);
    bringIn(all);
  }, [onShowAll, bringIn, exploration]);
  const clear = useCallback(() => setChoice(NOTHING_CHOSEN), []);
  const picker = useMemo(
    () => (
      <ExplorationPicker
        opened={picking}
        onOpened={setPicking}
        drawn={graph.elements.length}
        total={exploration.elements.length}
        document={document}
        isShown={shownOf}
        onPick={onPick}
        onAddAll={addAll}
        onClear={clear}
      />
    ),
    [picking, graph, exploration, document, shownOf, onPick, addAll, clear],
  );
  const closeVisibility = useCallback(() => setSeeing(false), []);
  // Relations shown or hidden leave the cards where they stand: each sized
  // for what it now carries, a card now drawn round others a frame round
  // them, and what comes beside what is in view. The reader places the
  // whole anew when they ask (Reorder diagram).
  const showRelations = useCallback(
    (next: ReadonlySet<RelationKind>) => {
      const box = canvas.current?.getBoundingClientRect();
      if (box !== undefined && toCanvas !== null)
        placeBeside(
          toCanvas({ x: box.x + box.width / 2, y: box.y + box.height / 2 }),
          [],
          true,
        );
      setRelations(next);
    },
    [toCanvas, placeBeside],
  );
  const side = useMemo(
    () => (
      <>
        {seeing && (
          <VisibilityPanel
            relations={relations}
            onRelations={showRelations}
            sections={sections}
            veiled={veiled}
            onVeil={setVeiled}
            onClose={closeVisibility}
          />
        )}
        {pickable && failure === null && <ShortcutLegend />}
      </>
    ),
    [
      seeing,
      relations,
      showRelations,
      sections,
      veiled,
      closeVisibility,
      pickable,
      failure,
    ],
  );
  const closeQuick = useCallback(() => setQuick(null), []);
  // The picker opened where the reader right-clicked: what it puts on the
  // diagram goes there, where there is a diagram to have a place on.
  const quickAdd = useMemo(
    () => (
      <QuickAdd
        spot={quick?.spot ?? null}
        drawn={graph.elements.length}
        total={exploration.elements.length}
        document={document}
        isShown={shownOf}
        onClose={closeQuick}
        onPick={(id) => {
          const at = quick?.at ?? null;
          if (at !== null && shownOf(id) !== true) placeBeside(at);
          onPick(id);
        }}
        onAddAll={addAll}
        onClear={clear}
      />
    ),
    [
      quick,
      graph,
      exploration,
      document,
      shownOf,
      closeQuick,
      placeBeside,
      onPick,
      addAll,
      clear,
    ],
  );

  return (
    // The model as it stands: nothing on it is marked as a change.
    <ChangeMarksContext.Provider value={false}>
      {/* What floats over the canvas, in a portal, is drawn in its theme too. */}
      <DiagramThemeContext.Provider value={theme}>
        <Stack
          gap={0}
          flex={1}
          className={classes.exploration}
          // How far off it is looked at from: all the page goes by to draw
          // less of it (exploration.module.css), its names then as large as
          // the layout left each card and frame the room for.
          data-detail={detail === 'all' ? undefined : detail}
          // So far off that a module's name needs more than its top.
          data-farthest={farthest || undefined}
          // With something in hand, what has nothing to do with it steps
          // back: drawn by the page from this, so no such card is told.
          data-in-hand={
            selection.length > 0 || bundleInHand !== null || undefined
          }
          style={NAME_SCALES}
        >
          {toolbar}
          <Box
            ref={canvas}
            component="section"
            // A theme draws the canvas and what lies on it, never the toolbar
            // above: its stylesheet hangs its root here (themes/themes.ts).
            className={theme.className}
            data-diagram-theme={theme.id}
            pos="relative"
            flex={1}
            mih={0}
            aria-label="Exploration of the system model"
          >
            {failure !== null ? (
              <Alert
                color="red"
                title="The elements could not be placed"
                m="md"
              >
                {failure}
              </Alert>
            ) : exploration.elements.length === 0 ? (
              <Text c="dimmed" p="lg">
                The scan found no modules, building blocks or behaviors.
              </Text>
            ) : graph.elements.length === 0 ? (
              // With nothing drawn a right click asks what to put there too:
              // there is no diagram yet for it to have a place on.
              <Box
                h="100%"
                className={classes.blank}
                data-part="blank"
                onContextMenu={(event) => {
                  event.preventDefault();
                  const box = event.currentTarget.getBoundingClientRect();
                  setQuick({
                    spot: {
                      left: event.clientX - box.left,
                      top: event.clientY - box.top,
                    },
                    at: null,
                  });
                }}
              />
            ) : (
              <DesignDocumentContext.Provider value={document}>
                <ExplorationReadingContext.Provider value={reading}>
                  <ExplorationSelectionContext.Provider value={selectionStore}>
                    <CardContextMenu toCanvas={toCanvas}>
                      <ReactFlow
                        nodes={visibleNodes}
                        edges={fitted ? edges : undefined}
                        nodeTypes={NODE_TYPES}
                        edgeTypes={EDGE_TYPES}
                        onNodesChange={onNodesChange}
                        onNodeDragStart={onNodeDragStart}
                        onNodeDrag={onNodeDrag}
                        onNodeDragStop={onNodeDragStop}
                        colorMode={scheme}
                        data-entry={ENTRY_ANIMATION ? 'animated' : undefined}
                        fitView
                        fitViewOptions={fitting}
                        {...CANVAS_FLOW}
                        minZoom={0.1}
                        maxZoom={2}
                        onInit={(instance) => {
                          setFlow(instance);
                          zoom.readZoom(instance);
                          setFitted(true);
                        }}
                        onMove={(event, viewport) => {
                          zoom.onMove(event, viewport);
                          setFitted(true);
                        }}
                        onMoveStart={zoom.onMoveStart}
                        onMoveEnd={zoom.onMoveEnd}
                        onPaneClick={() => {
                          letGo();
                          setQuick(null);
                        }}
                        // A right click on the empty canvas asks what to put there;
                        // a double click zooms in, as on any canvas.
                        onPaneContextMenu={(event) => {
                          event.preventDefault();
                          const box = canvas.current?.getBoundingClientRect();
                          if (flow === null || box === undefined) return;
                          setQuick({
                            spot: {
                              left: event.clientX - box.left,
                              top: event.clientY - box.top,
                            },
                            at: flow.screenToFlowPosition({
                              x: event.clientX,
                              y: event.clientY,
                            }),
                          });
                        }}
                        // Changed on each placement that moves a card, so the edges
                        // fade in anew once the cards are where it puts them.
                        // While a card is dragged, the edges' dashes hold still,
                        // unless dev tools ask for them to run on.
                        className={`${
                          moves % 2 === 0 ? classes.settled : classes.resettled
                        } ${gliding ? classes.gliding : ''} ${
                          arriving && placements === 1 ? classes.arriving : ''
                        } ${
                          dragging && !animateEdgesWhileDragging
                            ? classes.dragging
                            : ''
                        }`}
                      >
                        {selectionPanel}
                        {dragged !== null && (
                          <ViewportPortal>
                            <div
                              ref={outline}
                              aria-hidden
                              className={classes.outline}
                              style={{
                                width: dragged.width,
                                height: dragged.height,
                                transform: `translate(${dragged.at.x}px, ${dragged.at.y}px)`,
                              }}
                            />
                          </ViewportPortal>
                        )}
                        <Background {...(theme.background ?? DOT_GRID)} />
                      </ReactFlow>
                    </CardContextMenu>
                  </ExplorationSelectionContext.Provider>
                  <CanvasTooltips within={canvas} dragging={dragging} />
                </ExplorationReadingContext.Provider>
              </DesignDocumentContext.Provider>
            )}
            {failure === null && exploration.elements.length > 0 && picker}
            {/* Down the canvas's left side: the corner, the visibility panel
            under it, taking what room the shortcuts below it leave. */}
            <Box className={classes.side}>
              {corner}
              {side}
            </Box>
            {quickAdd}
            {sequenceFrom !== null && (
              // Its tooltips read the elements from the same document as the
              // canvas's, to say as much of them.
              <DesignDocumentContext.Provider value={document}>
                <CallSequenceModal
                  id={sequenceFrom}
                  calls={calls}
                  elements={elementsById}
                  onClose={() => setSequenceFrom(null)}
                  onShowOnExploration={(id) => {
                    setSequenceFrom(null);
                    if (drawn.has(id)) return readFromPanel(id);
                    onShowAll([id], true);
                    bringIn([id], null, true);
                  }}
                />
              </DesignDocumentContext.Provider>
            )}
            <BoxSelect within={canvas} startsOn={startsBox} onBox={selectBox} />
            {placing && nodes.length === 0 && failure === null && (
              <Text component="output" c="dimmed" p="lg" pos="absolute" top={0}>
                Placing the elements…
              </Text>
            )}
          </Box>
        </Stack>
      </DiagramThemeContext.Provider>
    </ChangeMarksContext.Provider>
  );
}

/**
 * The element in hand, read where it is written: from the design, with what
 * it does to it, when the design speaks of it; else from the model as it
 * stands, nothing on it marked.
 */
function InHandPanel({
  id,
  model,
  design,
  ...panel
}: {
  id: string;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  eyebrow: string;
  title: string;
  onSelectElement: (id: string) => void;
  onMinimize: () => void;
}) {
  const fromDesign = design?.designed.has(id) === true;
  const document = fromDesign ? design.document : model;
  return (
    <ChangeMarksContext.Provider value={fromDesign}>
      <DesignDocumentContext.Provider value={document}>
        <ElementPanel
          id={id}
          document={document}
          marked={fromDesign}
          {...panel}
        />
      </DesignDocumentContext.Provider>
    </ChangeMarksContext.Provider>
  );
}
