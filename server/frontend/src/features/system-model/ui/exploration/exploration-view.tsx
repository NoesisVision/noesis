import { Background, ReactFlow, ViewportPortal } from '@xyflow/react';
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChangeMarksContext,
  DesignDocumentContext,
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
import type { Dependency } from '#backend/app/system-model/dependencies.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { boundariesOf } from '../../boundary.ts';
import { callIndexOf, hasCalls } from '../../call-sequence.ts';
import { governedRulesOf } from '../../governed-rules.ts';
import { hasMessageFlow, messageIndexOf } from '../../message-flow.ts';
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
import { familiesOf } from '../../variants.ts';
import { ArchitectureModal } from './architecture-modal.tsx';
import { ArrangingProgress } from './arranging-progress.tsx';
import { BoundaryModal } from './boundary-modal.tsx';
import { BundleDetails } from './bundle-details.tsx';
import { BundleEdgeView } from './bundle-edge.tsx';
import { CallSequenceModal } from './call-sequence-modal.tsx';
import { CanvasTooltips } from './canvas-tooltips.tsx';
import { CardContextMenu } from './card-context-menu.tsx';
import { designedCallsOf } from './designed-calls.ts';
import {
  type DiagramTrail,
  DiagramTrailContext,
  stepOn,
  stepTo,
  moduleOfIn,
  moveOn,
  NO_TRAIL,
  stopOf,
  type Trail,
  trailFrom,
} from './diagram-trail.tsx';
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
  FIT_BESIDE,
  FIT_UNDER_CORNER,
  focusOn,
  RAISED_Z,
} from './exploration-timing.ts';
import { type Drawing, ExplorationToolbar } from './exploration-toolbar.tsx';
import { FindElement } from './find-element.tsx';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import {
  FAR_NAME_SCALE,
  MODULE_NAME_SCALE,
  MODULE_TOP,
} from './layout-exploration.ts';
import { isManyAtOnce, ManyAtOnce } from './many-at-once.tsx';
import { MessageFlowModal } from './message-flow-modal.tsx';
import { type CanvasPoint } from './place-locally.ts';
import { QuickAdd, type QuickAddSpot } from './quick-add.tsx';
import { RelationsModal } from './relations-modal.tsx';
import { ShortcutLegend } from './shortcut-legend.tsx';
import { DiagramThemeContext } from './themes/diagram-theme-context.ts';
import { useDiagramTheme } from './themes/use-diagram-theme.ts';
import { usePlacement } from './use-placement.ts';
import { hasSequence } from './use-reaches.ts';
import { VariantsModal } from './variants-modal.tsx';
import { VisibilityPanel } from './visibility-panel.tsx';
import classes from './exploration.module.css';

const NODE_TYPES = { element: ElementNode };

const EDGE_TYPES = { relation: FloatingEdgeView, bundle: BundleEdgeView };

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

const NOTHING_RELATED: ReturnType<typeof relatedToAll> = {
  relations: new Set(),
  elements: new Set(),
};

const startsBox = (target: Element) => {
  if (target.closest('.react-flow__pane') === null) return false;
  const node = target.closest('.react-flow__node');
  if (node === null) return true;
  return (
    node.querySelector('[data-part="container"]') !== null &&
    target.closest('button, .nodrag') === null
  );
};

const INTO_MS = 400;

const NAME_SCALES = {
  '--far-name-scale': FAR_NAME_SCALE,
  '--module-name-scale': MODULE_NAME_SCALE,
  '--module-top': MODULE_TOP,
} as CSSProperties;

export interface ExplorationCommand {
  slice: string;
  ids: readonly string[];
  shown: boolean;
}

export interface ExplorationViewProps {
  beside?: boolean;
  command?: ExplorationCommand | null;
  onCommandDone?: () => void;
  onDrawn?: (ids: readonly string[]) => void;
  onStanding?: (nodes: readonly ExplorationNode[]) => void;
  blank?: { title: string; onAsk: () => void };
  model: SystemModel;
  diagramId?: string;
  opensOn?: ElementChoice;
  designOpening?: ElementChoice;
  design?: ExploredDesign;
  corner?: ReactNode;
  arriving?: boolean;
  dependencies?: readonly Dependency[] | undefined;
}

const NO_CHANGES: ReadonlyMap<string, OutlineChange> = new Map();
const NO_DEPENDENCIES: readonly Dependency[] = [];

export function ExplorationView({
  model,
  diagramId = model.id,
  opensOn,
  designOpening,
  design,
  corner,
  arriving = false,
  beside = false,
  command = null,
  onCommandDone,
  onDrawn,
  onStanding,
  blank,
  dependencies = NO_DEPENDENCIES,
}: ExplorationViewProps) {
  const [fitting] = useState(() =>
    corner === undefined ? FIT : beside ? FIT_BESIDE : FIT_UNDER_CORNER,
  );
  const {
    features: { animateEdgesWhileDragging },
  } = useDevToolsContext();
  const exploration = useMemo(
    () => explorationOf(model, dependencies),
    [model, dependencies],
  );
  const [trail, setTrail] = useState<Trail>(NO_TRAIL);
  const neighbours = useMemo(() => neighboursOf(exploration), [exploration]);
  const elementsById = useMemo(
    () => byIdOf(exploration.elements),
    [exploration],
  );
  const boundaries = useMemo(
    () => boundariesOf(exploration, elementsById),
    [exploration, elementsById],
  );
  const calls = useMemo(
    () => callIndexOf(exploration.edges.invokes, elementsById),
    [exploration, elementsById],
  );
  const messages = useMemo(
    () => messageIndexOf(exploration, elementsById),
    [exploration, elementsById],
  );
  const families = useMemo(
    () => familiesOf(exploration, elementsById),
    [exploration, elementsById],
  );
  const rules = useMemo(() => governedRulesOf(model), [model]);
  const designedCalls = useMemo(
    () => (design === undefined ? null : designedCallsOf(design.document)),
    [design],
  );
  const sequenceCalls = useMemo(
    () =>
      designedCalls === null || designedCalls.removed.length === 0
        ? calls
        : callIndexOf(
            [...exploration.edges.invokes, ...designedCalls.removed],
            elementsById,
          ),
    [calls, designedCalls, exploration, elementsById],
  );
  const sections = useMemo(() => elementSectionsOf(exploration), [exploration]);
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
  const [veiled, setVeiled] = useState<ReadonlySet<string>>(() => new Set());
  const [seeing, setSeeing] = useState(false);
  const [relations, setRelations] = useState<ReadonlySet<RelationKind>>(
    () =>
      opening?.relations ??
      new Set([
        'contains',
        'state',
        'input',
        'output',
        'invokes',
        'actorInvokes',
      ]),
  );
  const [drawing, setDrawing] = useState<Drawing>({
    orthogonal: opened?.edges?.orthogonal ?? true,
    animated: opened?.edges?.animated ?? true,
  });
  const { orthogonal, animated } = drawing;
  const theme = useDiagramTheme();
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

  const [selection, setSelection] = useState<readonly string[]>([]);
  const [bundleInHand, setBundleInHand] = useState<string | null>(null);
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
    arranged,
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
  const [fitted, setFitted] = useState(false);
  const toCanvas = useMemo(
    () => (flow === null ? null : flow.screenToFlowPosition),
    [flow],
  );

  const steps = useRef<DiagramSteps>(opened ?? { list: [], at: -1 });
  const [stepAt, setStepAt] = useState({
    at: opened?.at ?? -1,
    count: opened?.list.length ?? 0,
  });
  const now = useRef({ stored, relations, slotsHidden, nodes });
  useLayoutEffect(() => {
    now.current = { stored, relations, slotsHidden, nodes };
  });
  const standing = useRef(onStanding);
  useLayoutEffect(() => {
    standing.current = onStanding;
  });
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
    standing.current?.(step.nodes);
  }, [placements, edits, diagramId]);
  const goTo = useCallback(
    (by: -1 | 1) => {
      const held = steps.current;
      const step = held.list[held.at + by];
      if (step === undefined) return;
      steps.current = { ...held, at: held.at + by };
      setStepAt({ at: held.at + by, count: held.list.length });
      rememberSteps(diagramId, steps.current);
      standing.current?.(step.nodes);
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
  useEffect(() => {
    steps.current = { ...steps.current, edges: { orthogonal, animated } };
    rememberSteps(diagramId, steps.current);
  }, [orthogonal, animated, diagramId]);
  const undo = useCallback(() => goTo(-1), [goTo]);
  const redo = useCallback(() => goTo(1), [goTo]);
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
  const detail = useStoreValue(zoom.level, detailAt);
  const farthest = useStoreValue(zoom.level, isFarthest);
  const detailNow = useRef(detail);
  useLayoutEffect(() => {
    detailNow.current = detail;
  });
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
  const readFromPanel = useCallback(
    (id: string) => {
      setBundleInHand(null);
      setSelection([id]);
      if (flow !== null) centreOn(flow, [id]);
    },
    [flow],
  );
  const [picking, setPicking] = useState(false);
  const [quick, setQuick] = useState<{
    spot: QuickAddSpot;
    at: CanvasPoint | null;
  } | null>(null);
  const canvas = useRef<HTMLElement>(null);
  useEvenCtrlZoom(canvas);
  const zoomLayers = useRef<HTMLElement[]>([]);
  const writeZoom = useCallback(() => {
    const value = String(zoom.level.get());
    for (const layer of zoomLayers.current)
      layer.style.setProperty('--zoom', value);
  }, [zoom.level]);
  useEffect(() => zoom.level.subscribe(writeZoom), [zoom.level, writeZoom]);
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
  const inDetail = useMemo(() => graphInDetail(graph, detail), [graph, detail]);
  const steppingBack = useMemo(() => steppingBackOf(graph), [graph]);
  const bundled = useMemo(() => bundlesOf(graph, inDetail), [graph, inDetail]);
  const bundleHeld = useMemo(
    () => bundled.bundles.find(({ id }) => id === bundleInHand) ?? null,
    [bundled, bundleInHand],
  );
  const related = useMemo(() => {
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
    return selection.length === 0
      ? NOTHING_RELATED
      : relatedToAll({ ...graph, relations: inDetail.relations }, selection);
  }, [graph, inDetail, selection, bundleHeld]);
  const inHand = useMemo(
    () =>
      selection.length === 1
        ? (exploration.elements.find(({ id }) => id === selected) ?? null)
        : null,
    [exploration, selection, selected],
  );
  const { folded, fold, unfold } = useDetailsFold(inHand?.id ?? bundleInHand);
  const drawn = useMemo(
    () => new Set(graph.elements.map(({ id }) => id)),
    [graph],
  );
  const isShown = useCallback((id: string) => drawn.has(id), [drawn]);
  const [many, setMany] = useState<{ count: number; add: () => void } | null>(
    null,
  );
  const unlessMany = useCallback(
    (ids: readonly string[], add: () => void) => {
      const count = new Set(ids.filter((id) => !drawn.has(id))).size;
      if (!isManyAtOnce(count)) return add();
      setPicking(false);
      setQuick(null);
      setMany({ count, add });
    },
    [drawn],
  );
  const present = useMemo(
    () => new Set([...drawn, ...graph.folded]),
    [drawn, graph.folded],
  );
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
  const insideOf = useMemo(() => {
    const kids = new Map<string, string[]>();
    for (const { id, container } of exploration.elements)
      if (container !== null)
        kids.set(container, [...(kids.get(container) ?? []), id]);
    const all = (id: string): string[] =>
      (kids.get(id) ?? []).flatMap((kid) => [kid, ...all(kid)]);
    return all;
  }, [exploration]);
  const shown = useMemo(
    () => howMuchDrawn(exploration, drawn),
    [exploration, drawn],
  );
  const shownOf = useCallback((id: string) => shown.get(id) ?? false, [shown]);
  const bringIn = useCallback(
    (ids: readonly string[], from: string | null = null, centred = false) => {
      const added = ids.filter((id) => !drawn.has(id));
      if (added.length === 0) return;
      focusAfter.current = { ids: added, from, centred };
      setSelection(added);
    },
    [drawn],
  );
  const diagram = stopOf(trail);
  const closeDiagrams = () => setTrail(NO_TRAIL);
  const showFromDiagram = (id: string) => {
    setTrail(NO_TRAIL);
    showOnExploration(id);
  };
  const diagramTrail: DiagramTrail = {
    trail,
    onOpen: (step) => setTrail((now) => stepOn(now, step)),
    onMove: (id) => setTrail((now) => moveOn(now, id)),
    onGo: (at) => setTrail((now) => stepTo(now, at)),
    sequenced: (id) => hasSequence(id, { calls }),
    moduleOf: (id) => moduleOfIn(elementsById, id),
    rootOf: (id) => boundaries.get(id)?.[0] ?? null,
    flowed: (id) => hasMessageFlow(messages, elementsById, id),
    contractOf: (id) => families.of.get(id)?.[0] ?? null,
  };
  const showOnExploration = (id: string) => {
    if (drawn.has(id)) return readFromPanel(id);
    onShowAll([id], true);
    bringIn([id], null, true);
  };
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
  const goToCard = useCallback(
    (id: string) => {
      setSelection([id]);
      showInSight([id], true);
    },
    [showInSight],
  );
  const goInto = useCallback(
    (id: string) => {
      const now = performance.now();
      const into = wentInto.current;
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
  const onPick = useCallback(
    (id: string, before?: () => void) => {
      const inside = insideOf(id);
      if (!drawn.has(id)) {
        before?.();
        onShowAll([id], true);
        bringIn([id], null, true);
      } else if (inside.some((each) => !drawn.has(each)))
        unlessMany(inside, () => {
          before?.();
          onShowAll([id, ...inside], true);
          bringIn(inside, id, true);
        });
      else {
        before?.();
        onShowAll([id, ...inside], false);
      }
    },
    [insideOf, drawn, onShowAll, bringIn, unlessMany],
  );
  const remove = useCallback(
    (ids: readonly string[], from: string) => {
      const gone = removalOf(graph, ids);
      placeBeside(from);
      onShowAll(gone, false);
      setSelection((held) => held.filter((id) => !gone.includes(id)));
    },
    [graph, placeBeside, onShowAll],
  );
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
        unlessMany(ids, () => {
          placeBeside(at ?? from, thenArrange ? [from] : []);
          onShowAll(ids, shown, bySlot);
          bringIn(ids, from);
        });
      },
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
      onToggleSlots: (id: string, group: SlotGroup) => {
        placeBeside(id, [], true);
        setSlotsHidden((now) => {
          const cards = new Set(now[group]);
          if (!cards.delete(id)) cards.add(id);
          return { ...now, [group]: cards };
        });
      },
      calls,
      onSequence: (id: string) => setTrail(trailFrom({ kind: 'sequence', id })),
      onRelations: (id: string) =>
        setTrail(trailFrom({ kind: 'relations', id })),
      onArchitecture: (id: string) =>
        setTrail(trailFrom({ kind: 'architecture', id })),
      boundaries,
      onBoundary: (from: string) => {
        const [id] = boundaries.get(from) ?? [];
        if (id !== undefined)
          setTrail(trailFrom({ kind: 'boundary', id, from }));
      },
    }),
    [
      calls,
      boundaries,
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
      unlessMany,
      arrange,
      slotGroups,
      slotsHidden,
    ],
  );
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
  useLetGoOnEscape(selection.length > 0 || bundleInHand !== null, letGo);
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
  const depthOf = useMemo(() => depthsOf(graph.elements), [graph]);
  const deepest = useMemo(() => Math.max(0, ...depthOf.values()), [depthOf]);
  const edges = useMemo(() => {
    const own = ({ id }: { id: string }) => related.relations.has(id);
    const holding = selection.length > 0 || bundleHeld !== null;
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

  useEffect(() => {
    zoomLayers.current = [
      ...(canvas.current?.querySelectorAll<HTMLElement>(
        '.react-flow__edges, .react-flow__edgelabel-renderer',
      ) ?? []),
    ];
    writeZoom();
  }, [edges, writeZoom]);

  const onlyDesign = useMemo(() => {
    if (design === undefined || designOpening === undefined) return undefined;
    const designAlone = choiceWithin(designOpening, exploration);
    return {
      drawn: sameChoice(choice, designAlone),
      onShow: () => {
        setChoice(designAlone);
        setSelection([]);
      },
    };
  }, [design, designOpening, exploration, choice]);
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
  const visibilityPanel = useMemo(
    () => (
      <VisibilityPanel
        relations={relations}
        onRelations={showRelations}
        sections={sections}
        veiled={veiled}
        onVeil={setVeiled}
      />
    ),
    [relations, showRelations, sections, veiled],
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
        visibilityPanel={visibilityPanel}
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
      visibilityPanel,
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
    unlessMany(all, () => {
      onShowAll(all, true);
      bringIn(all);
    });
  }, [onShowAll, bringIn, exploration, unlessMany]);
  useEffect(() => onDrawn?.([...drawn]), [drawn, onDrawn]);
  const obey = useEffectEvent(({ ids, shown }: ExplorationCommand) => {
    onShowAll(ids, shown);
    if (shown) bringIn(ids);
    else setSelection([]);
    onCommandDone?.();
  });
  useEffect(() => {
    if (command === null) return;
    const frame = requestAnimationFrame(() => obey(command));
    return () => cancelAnimationFrame(frame);
  }, [command]);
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
        blank={blank}
      />
    ),
    [
      picking,
      graph,
      exploration,
      document,
      shownOf,
      onPick,
      addAll,
      clear,
      blank,
    ],
  );
  const side = useMemo(
    () => <>{pickable && failure === null && <ShortcutLegend />}</>,
    [pickable, failure],
  );
  const closeQuick = useCallback(() => setQuick(null), []);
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
          onPick(id, () => {
            if (at !== null && shownOf(id) !== true) placeBeside(at);
          });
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
    <ChangeMarksContext.Provider value={false}>
      <DiagramThemeContext.Provider value={theme}>
        <DiagramTrailContext.Provider value={diagramTrail}>
          <Stack
            gap={0}
            flex={1}
            className={classes.exploration}
            data-detail={detail === 'all' ? undefined : detail}
            data-farthest={farthest || undefined}
            data-in-hand={
              selection.length > 0 || bundleInHand !== null || undefined
            }
            style={NAME_SCALES}
          >
            {toolbar}
            <Box
              ref={canvas}
              component="section"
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
                    <ExplorationSelectionContext.Provider
                      value={selectionStore}
                    >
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
                          className={`${
                            moves % 2 === 0
                              ? classes.settled
                              : classes.resettled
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
              <Box className={classes.side}>
                {corner}
                {side}
              </Box>
              {quickAdd}
              {diagram !== null && (
                <DesignDocumentContext.Provider value={document}>
                  {diagram.kind === 'sequence' ? (
                    <CallSequenceModal
                      key={trail.at}
                      id={diagram.id}
                      calls={sequenceCalls}
                      elements={elementsById}
                      model={document}
                      design={design}
                      callChanges={designedCalls?.changes}
                      onClose={closeDiagrams}
                      onShowOnExploration={showFromDiagram}
                    />
                  ) : diagram.kind === 'relations' ? (
                    <RelationsModal
                      key={trail.at}
                      id={diagram.id}
                      exploration={exploration}
                      elements={elementsById}
                      model={document}
                      design={design}
                      drawing={drawing}
                      onDrawing={setDrawing}
                      onShowOnExploration={showFromDiagram}
                      onClose={closeDiagrams}
                    />
                  ) : diagram.kind === 'boundary' ? (
                    <BoundaryModal
                      key={trail.at}
                      id={diagram.id}
                      from={diagram.from ?? diagram.id}
                      roots={boundaries.get(diagram.from ?? diagram.id) ?? []}
                      exploration={exploration}
                      elements={elementsById}
                      model={document}
                      design={design}
                      onShowOnExploration={showFromDiagram}
                      onClose={closeDiagrams}
                    />
                  ) : diagram.kind === 'flow' ? (
                    <MessageFlowModal
                      key={trail.at}
                      id={diagram.id}
                      messages={messages}
                      rules={rules}
                      elements={elementsById}
                      model={document}
                      design={design}
                      onShowOnExploration={showFromDiagram}
                      onClose={closeDiagrams}
                    />
                  ) : diagram.kind === 'variants' ? (
                    <VariantsModal
                      key={trail.at}
                      id={diagram.id}
                      from={diagram.from ?? diagram.id}
                      families={families}
                      exploration={exploration}
                      calls={calls}
                      rules={rules}
                      elements={elementsById}
                      model={document}
                      design={design}
                      onShowOnExploration={showFromDiagram}
                      onClose={closeDiagrams}
                    />
                  ) : (
                    <ArchitectureModal
                      key={trail.at}
                      id={diagram.id}
                      elements={elementsById}
                      model={document}
                      design={design}
                      drawing={drawing}
                      onDrawing={setDrawing}
                      onShowOnExploration={showFromDiagram}
                      onClose={closeDiagrams}
                    />
                  )}
                </DesignDocumentContext.Provider>
              )}
              <BoxSelect
                within={canvas}
                startsOn={startsBox}
                onBox={selectBox}
              />
              {placing && nodes.length === 0 && failure === null && (
                <Text
                  component="output"
                  c="dimmed"
                  p="lg"
                  pos="absolute"
                  top={0}
                >
                  Placing the elements…
                </Text>
              )}
              <ArrangingProgress
                arranged={arranged}
                count={graph.elements.length}
              />
              {many !== null && (
                <ManyAtOnce
                  count={many.count}
                  onCancel={() => setMany(null)}
                  onAdd={() => {
                    setMany(null);
                    many.add();
                  }}
                />
              )}
            </Box>
          </Stack>
        </DiagramTrailContext.Provider>
      </DiagramThemeContext.Provider>
    </ChangeMarksContext.Provider>
  );
}
