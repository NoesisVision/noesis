import {
  type FitViewOptions,
  type NodeChange,
  type OnNodeDrag,
  type ReactFlowInstance,
  useNodesState,
} from '@xyflow/react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { byIdOf } from '#/shared/collections.ts';
import { useDevToolsContext } from '#/shared/dev-tools/dev-tools-context.tsx';
import '@xyflow/react/dist/base.css';
import { createStore } from '#/shared/store.ts';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';
import { type FloatingEdge } from '#/shared/ui/diagram-canvas/floating-edge.tsx';
import { type ExplorationGraph } from '../../system-model-exploration.ts';
import { type Arranging, arrangeOffThread } from './arrange-off-thread.ts';
import { type BundleEdge } from './bundle-edge.tsx';
import { type ExplorationNode } from './element-node.tsx';
import {
  absoluteOf,
  descendantsOf,
  type HeldCard,
  measuredOf,
  nodeOf,
  standingOf,
  standsAsBefore,
  withHandle,
} from './exploration-nodes.ts';
import {
  GLIDE_MS,
  LEAVING_MS,
  LIVE_DRAG,
  SHOW_ARRANGING_AFTER_MS,
} from './exploration-timing.ts';
import { layoutByLines } from './layout-by-lines.ts';
import { layoutByRelations, QUICK } from './layout-by-relations.ts';
import {
  inGraphOrder,
  layoutExploration,
  layoutWithin,
  type PlacedElement,
  type Stood,
} from './layout-exploration.ts';
import {
  arrangeWithin,
  type CanvasRect,
  landsIn,
  movedAllTo,
  refusingFrames,
  type CanvasPoint,
  placeLocally,
} from './place-locally.ts';

const NONE_IN_HAND: readonly string[] = [];

function stoodIn(
  graph: ExplorationGraph,
  nodes: ExplorationNode[],
): Stood | undefined {
  const parentOf = new Map(
    graph.elements.map(({ id, parent }) => [id, parent]),
  );
  const stood = new Map(
    standingOf(nodes)
      .filter(({ element }) => parentOf.get(element.id) === element.parent)
      .map(({ element, x, y }) => [element.id, { x, y }]),
  );
  return stood.size === 0 ? undefined : stood;
}

function alongWith(
  nodes: ExplorationNode[],
  dragged: string,
  inHand: readonly string[],
): ExplorationNode[] {
  if (!inHand.includes(dragged)) return [];
  const byId = byIdOf(nodes);
  const roundOf = (id: string): string[] => {
    const parent = byId.get(id)?.parentId;
    return parent === undefined ? [] : [parent, ...roundOf(parent)];
  };
  const stays = new Set(roundOf(dragged));
  const going = new Set(inHand.filter((id) => !stays.has(id)));
  return [...going].flatMap((id) => {
    const node = byId.get(id);
    if (node === undefined || node.data.leaving === true || id === dragged)
      return [];
    return roundOf(id).some((round) => going.has(round)) ? [] : [node];
  });
}

const alongAt = (
  along: readonly { id: string; start: CanvasPoint; origin: CanvasPoint }[],
  start: CanvasPoint,
  now: CanvasPoint,
) =>
  along.map(({ id, start: from, origin }) => ({
    id,
    origin,
    at: { x: from.x + now.x - start.x, y: from.y + now.y - start.y },
  }));

interface LocalChange {
  anchor: string | CanvasPoint;
  graph: ExplorationGraph | null;
  asSized: boolean;
}

export function usePlacement(
  graph: ExplorationGraph,
  opening: { nodes: ExplorationNode[] } | null,
  inHand: readonly string[] = NONE_IN_HAND,
  fitting: FitViewOptions = FIT,
) {
  const {
    features: { outlineDragForBigGroups, placeByKinds },
  } = useDevToolsContext();
  const [nodes, setNodes, onNodesMoved] = useNodesState<ExplorationNode>([]);
  const [asked, setAsked] = useState(0);
  const [placed, setPlaced] = useState<{
    graph: ExplorationGraph;
    asked: number;
    local: boolean;
    fit: boolean;
  } | null>(null);
  const latest = useRef({ nodes, placed, inHand });
  useLayoutEffect(() => {
    latest.current = { nodes, placed, inHand };
  });
  const local = useRef<LocalChange | null>(null);
  const arrangeAfter = useRef<readonly string[]>([]);
  const placeBeside = useCallback(
    (
      anchor: string | CanvasPoint,
      thenArrange: readonly string[] = [],
      asSized = false,
    ) => {
      local.current = {
        anchor,
        graph: latest.current.placed?.graph ?? null,
        asSized,
      };
      arrangeAfter.current = thenArrange;
    },
    [],
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [placements, setPlacements] = useState(0);
  const [moves, setMoves] = useState(0);
  const [flow, setFlow] = useState<ReactFlowInstance<
    ExplorationNode,
    FloatingEdge | BundleEdge
  > | null>(null);
  const [gliding, setGliding] = useState(false);
  useEffect(() => {
    if (placements === 0) return;
    const glide = setTimeout(() => setGliding(false), GLIDE_MS);
    const gone = setTimeout(
      () => setNodes((shown) => shown.filter(({ data }) => !data.leaving)),
      LEAVING_MS,
    );
    return () => {
      clearTimeout(glide);
      clearTimeout(gone);
    };
  }, [placements, setNodes]);

  const [edits, setEdits] = useState(0);
  const dropGlide = useRef<number | null>(null);
  const stopDropGlide = useCallback(() => {
    if (dropGlide.current !== null) cancelAnimationFrame(dropGlide.current);
    dropGlide.current = null;
  }, []);
  useEffect(() => stopDropGlide, [stopDropGlide]);

  const landNodes = useCallback(
    (next: ExplorationNode[]) => {
      stopDropGlide();
      const stood = byIdOf(latest.current.nodes);
      const moving = next.some((node) => {
        const was = stood.get(node.id);
        return (
          was === undefined ||
          was.data.leaving === true ||
          was.parentId !== node.parentId ||
          was.position.x !== node.position.x ||
          was.position.y !== node.position.y
        );
      });
      if (moving) setMoves((count) => count + 1);
      setNodes((shown) => {
        const kept = new Set(next.map(({ id }) => id));
        const leaving = shown
          .filter(({ id }) => !kept.has(id))
          .map((node) => ({ ...node, data: { ...node.data, leaving: true } }));
        const before = byIdOf(shown);
        const landed = next.map((given) => {
          const node = withHandle(given);
          const was = before.get(node.id);
          if (was === undefined) return measuredOf(node);
          return standsAsBefore(was, node) ? was : node;
        });
        return [...landed, ...leaving];
      });
      setGliding(true);
      setPlacements((count) => count + 1);
      setFailure(null);
    },
    [setNodes, stopDropGlide],
  );

  const dropNodes = useCallback(
    (
      next: ExplorationNode[],
      letGo: readonly { id: string; at: CanvasPoint }[],
    ) => {
      stopDropGlide();
      const from = byIdOf(latest.current.nodes);
      for (const { id, at } of letGo) {
        const was = from.get(id);
        if (was !== undefined) from.set(id, { ...was, position: at });
      }
      const sized = (node: ExplorationNode): ExplorationNode =>
        node.width === undefined || node.height === undefined
          ? node
          : { ...node, measured: { width: node.width, height: node.height } };
      const landed = next.map((given) => {
        const node = withHandle(given);
        const before = from.get(node.id);
        return before !== undefined && standsAsBefore(before, node)
          ? before
          : sized(node);
      });
      const still = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      const started = performance.now();
      const frame = (now: number) => {
        const t = Math.min(1, (now - started) / GLIDE_MS);
        if (t === 1 || still) {
          dropGlide.current = null;
          setNodes(landed);
          setEdits((count) => count + 1);
          return;
        }
        const k = 1 - (1 - t) ** 3;
        const between = (a: number | undefined, b: number | undefined) =>
          a === undefined || b === undefined ? b : a + (b - a) * k;
        setNodes(
          landed.map((node) => {
            const before = from.get(node.id);
            if (
              before === undefined ||
              before === node ||
              before.parentId !== node.parentId
            )
              return node;
            return sized({
              ...node,
              position: {
                x: between(before.position.x, node.position.x)!,
                y: between(before.position.y, node.position.y)!,
              },
              width: between(before.width, node.width),
              height: between(before.height, node.height),
            });
          }),
        );
        dropGlide.current = requestAnimationFrame(frame);
      };
      dropGlide.current = requestAnimationFrame(frame);
      setFailure(null);
    },
    [setNodes, stopDropGlide],
  );
  const land = useCallback(
    (elements: PlacedElement[]) => landNodes(elements.map(nodeOf)),
    [landNodes],
  );

  const restoring = useRef<{
    nodes: ExplorationNode[];
    fit: boolean;
  } | null>(opening === null ? null : { nodes: opening.nodes, fit: true });
  const restore = useCallback(
    (nodes: ExplorationNode[], afterChange: boolean) => {
      if (afterChange) restoring.current = { nodes, fit: false };
      else landNodes(nodes);
    },
    [landNodes],
  );

  const [held, setHeld] = useState<HeldCard | null>(null);
  const [dragging, setDragging] = useState(false);
  const [raised, setRaised] = useState<string | null>(null);
  const outline = useRef<HTMLDivElement>(null);
  const holding = useRef<{
    id: string;
    origin: CanvasPoint;
    start: CanvasPoint;
    live: boolean;
    along: readonly { id: string; start: CanvasPoint; origin: CanvasPoint }[];
    refusing: readonly CanvasRect[];
    size: { width: number; height: number };
  } | null>(null);
  const lifted = useRef<HTMLElement[]>([]);
  const lower = () => {
    for (const each of lifted.current) each.style.removeProperty('will-change');
    lifted.current = [];
  };
  const onNodeDragStart = useCallback<OnNodeDrag<ExplorationNode>>(
    (event, node) => {
      stopDropGlide();
      const shown = latest.current.nodes;
      const origin =
        node.parentId === undefined
          ? { x: 0, y: 0 }
          : absoluteOf(shown, node.parentId);
      setDragging(true);
      const ids = new Set([node.id, ...descendantsOf(shown, node.id)]);
      const live = !outlineDragForBigGroups || ids.size <= LIVE_DRAG;
      lower();
      const layer =
        event.target instanceof Element
          ? event.target.closest('.react-flow__nodes')
          : null;
      if (live && ids.size > 1 && layer !== null) {
        lifted.current = [
          ...layer.querySelectorAll<HTMLElement>('.react-flow__node'),
        ].filter((each) => ids.has(each.dataset.id ?? ''));
        for (const each of lifted.current)
          each.style.setProperty('will-change', 'transform');
      }
      const along = alongWith(shown, node.id, latest.current.inHand).map(
        (each) => ({
          id: each.id,
          start: each.position,
          origin:
            each.parentId === undefined
              ? { x: 0, y: 0 }
              : absoluteOf(shown, each.parentId),
        }),
      );
      const drawn = latest.current.placed?.graph;
      const refusing =
        drawn === undefined
          ? []
          : refusingFrames(standingOf(shown), drawn, node.id);
      holding.current = {
        id: node.id,
        origin,
        start: node.position,
        live,
        along,
        refusing,
        size: {
          width: node.measured?.width ?? node.width ?? 0,
          height: node.measured?.height ?? node.height ?? 0,
        },
      };
      if (live) {
        setRaised(node.id);
        return;
      }
      setHeld({
        id: node.id,
        width: node.measured?.width ?? node.width ?? 0,
        height: node.measured?.height ?? node.height ?? 0,
        at: { x: origin.x + node.position.x, y: origin.y + node.position.y },
      });
    },
    [stopDropGlide, outlineDragForBigGroups],
  );
  const onNodeDrag = useCallback<OnNodeDrag<ExplorationNode>>(
    (_, node) => {
      const now = holding.current;
      if (now === null) return;
      if (now.live) {
        if (now.along.length === 0) return;
        const there = byIdOf(alongAt(now.along, now.start, node.position));
        setNodes((all) =>
          all.map((each) => {
            const at = there.get(each.id)?.at;
            return at === undefined ? each : { ...each, position: at };
          }),
        );
        return;
      }
      const shown = outline.current;
      if (shown === null) return;
      const x = now.origin.x + node.position.x;
      const y = now.origin.y + node.position.y;
      shown.style.transform = `translate(${x}px, ${y}px)`;
      const refused = landsIn(now.refusing, { x, y, ...now.size });
      if (refused !== (shown.dataset.refused !== undefined))
        shown.toggleAttribute('data-refused', refused);
    },
    [setNodes],
  );
  const onNodeDragStop = useCallback<OnNodeDrag<ExplorationNode>>(
    (_, node) => {
      const now = holding.current;
      holding.current = null;
      lower();
      setHeld(null);
      setDragging(false);
      setRaised(null);
      if (now === null) return;
      const shown = latest.current.nodes;
      if (now.start.x === node.position.x && now.start.y === node.position.y)
        return;
      const drawn = latest.current.placed?.graph;
      const letGo = [
        { id: node.id, at: node.position, origin: now.origin },
        ...alongAt(now.along, now.start, node.position),
      ];
      const moves = letGo.map(({ id, at, origin }) => ({
        id,
        to: { x: origin.x + at.x, y: origin.y + at.y },
      }));
      const elements =
        drawn === undefined
          ? null
          : movedAllTo(standingOf(shown), drawn, moves);
      if (elements !== null) return dropNodes(elements.map(nodeOf), letGo);
      const there = byIdOf(letGo);
      setNodes((all) =>
        all.map((each) => {
          const at = there.get(each.id)?.at;
          return at === undefined ? each : { ...each, position: at };
        }),
      );
      setEdits((count) => count + 1);
    },
    [dropNodes, setNodes],
  );

  const settled = useRef<{
    graph: ExplorationGraph;
    asked: number;
  } | null>(null);
  const [arranged] = useState(() => createStore<number | null>(null));
  const arranging = useRef<{
    graph: ExplorationGraph;
    asked: number;
    stop: () => void;
  } | null>(null);
  const stopArranging = useCallback(() => {
    arranging.current?.stop();
    arranging.current = null;
    arranged.set(null);
  }, [arranged]);
  useEffect(() => stopArranging, [stopArranging]);
  useEffect(() => {
    const was = settled.current;
    if (was !== null && was.graph === graph && was.asked === asked) return;
    const now = arranging.current;
    if (now !== null && now.graph === graph && now.asked === asked) return;
    stopArranging();
    const askedFor = was !== null && was.asked !== asked;
    const done = (local: boolean, fit = false) => {
      settled.current = { graph, asked };
      setPlaced({ graph, asked, local, fit });
    };

    const back = restoring.current;
    if (back !== null) {
      restoring.current = null;
      local.current = null;
      landNodes(back.nodes);
      done(!back.fit, back.fit);
      return;
    }

    const change = local.current;
    local.current = null;
    const last = latest.current.placed;
    if (
      change !== null &&
      last !== null &&
      last.graph === change.graph &&
      last.asked === asked
    ) {
      const elements = placeLocally(
        standingOf(latest.current.nodes),
        graph,
        change.anchor,
        { asSized: change.asSized },
      );
      if (elements !== null) {
        land(elements);
        done(true);
        return;
      }
    }

    const stood = askedFor ? undefined : stoodIn(graph, latest.current.nodes);
    if (!placeByKinds && stood === undefined) {
      let spent = 0;
      let shown = false;
      const showing = setTimeout(() => {
        shown = true;
        arranged.set(spent);
      }, SHOW_ARRANGING_AFTER_MS);
      const job: Arranging = arrangeOffThread(graph, (share) => {
        spent = share;
        if (shown) arranged.set(share);
      });
      const mine = {
        graph,
        asked,
        stop: () => {
          clearTimeout(showing);
          job.cancel();
        },
      };
      arranging.current = mine;
      const finish = () => {
        if (arranging.current !== mine) return false;
        stopArranging();
        return true;
      };
      job.placed.then(
        (elements) => {
          if (!finish()) return;
          land(inGraphOrder(graph, elements));
          done(false);
        },
        (error: unknown) => {
          if (!finish()) return;
          setFailure(error instanceof Error ? error.message : String(error));
          done(false);
        },
      );
      return;
    }

    try {
      land(
        inGraphOrder(
          graph,
          (placeByKinds
            ? layoutExploration(graph)
            : layoutByRelations(graph, null, QUICK, stood)
          ).elements,
        ),
      );
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
    done(false);
  }, [graph, asked, land, landNodes, placeByKinds, arranged, stopArranging]);

  const arrange = useCallback(
    (id: string) => {
      const drawn = latest.current.placed?.graph;
      if (
        drawn === undefined ||
        !drawn.elements.some(({ parent }) => parent === id)
      )
        return;
      const elements = arrangeWithin(
        standingOf(latest.current.nodes),
        drawn,
        id,
        placeByKinds
          ? layoutWithin(drawn, id)
          : layoutByLines(drawn, id).elements,
      );
      if (elements === null) setAsked((count) => count + 1);
      else land(elements);
    },
    [land, placeByKinds],
  );

  useEffect(() => {
    const ids = arrangeAfter.current;
    if (ids.length === 0 || placed === null) return;
    arrangeAfter.current = [];
    if (!placed.local) return;
    void ids.reduce(
      (before, id) =>
        before
          .then(
            () => new Promise((drawnNow) => requestAnimationFrame(drawnNow)),
          )
          .then(() => arrange(id)),
      Promise.resolve(),
    );
  }, [placed, arrange]);

  useEffect(() => {
    if (placed === null || !placed.fit || flow === null) return;
    const frame = requestAnimationFrame(() => void flow.fitView(fitting));
    return () => cancelAnimationFrame(frame);
  }, [placed, flow, fitting]);

  const onNodesChange = useCallback(
    (all: NodeChange<ExplorationNode>[]) => {
      const now = holding.current;
      const dragged = now === null || now.live ? undefined : now.id;
      const changes = all.filter(
        (change) => !(change.type === 'position' && change.id === dragged),
      );
      if (changes.length === 0) return;
      onNodesMoved(changes);
    },
    [onNodesMoved],
  );

  const autoPlace = useCallback(() => setAsked((count) => count + 1), []);
  const placing =
    placed === null || placed.graph !== graph || placed.asked !== asked;
  return {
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
    held,
    dragging,
    raised,
    outline,
    flow,
    setFlow,
  };
}
