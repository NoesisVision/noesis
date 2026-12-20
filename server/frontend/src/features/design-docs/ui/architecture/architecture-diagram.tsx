import { IconRoute } from '@tabler/icons-react';
import {
  Background,
  type Edge,
  ReactFlow,
  type ReactFlowInstance,
} from '@xyflow/react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useChangeColour } from '#/features/design-docs/ui/model-tree/use-change-colour.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { useComputedColorScheme } from '#/shared/design-system/color-scheme.ts';
import { Stack } from '#/shared/design-system/stack.tsx';
import '@xyflow/react/dist/base.css';
import { Text } from '#/shared/design-system/text.tsx';
import { ToolbarOptions } from '#/shared/ui/canvas-toolbar.tsx';
import { DOT_GRID } from '#/shared/ui/diagram-canvas/canvas-background.ts';
import {
  CANVAS_FLOW,
  useCanvasZoom,
} from '#/shared/ui/diagram-canvas/canvas-flow.ts';
import { useLetGoOnEscape } from '#/shared/ui/diagram-canvas/canvas-keys.ts';
import { centreOn } from '#/shared/ui/diagram-canvas/centre-on.ts';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';
import { FloatingEdgeView } from '#/shared/ui/diagram-canvas/floating-edge.tsx';
import { LaneEdgeView } from '#/shared/ui/diagram-canvas/lane-edge.tsx';
import { useEvenCtrlZoom } from '#/shared/ui/diagram-canvas/use-even-ctrl-zoom.ts';
import { DiagramFrame } from '#/shared/ui/diagram-frame.tsx';
import { SideList } from '#/shared/ui/side-list.tsx';
import { ZoomControls } from '#/shared/ui/zoom-controls.tsx';
import type { ArchitectureOutline } from '../../architecture-outline.ts';
import type { TypeRing } from '../../building-block-types.ts';
import { architectureEdgeOf, type EdgeDrawing } from './architecture-edges.ts';
import {
  fades,
  isFrame,
  type Kind,
  KINDS,
  LEGEND,
} from './architecture-kinds.ts';
import {
  cardIdOf,
  clearOf,
  type DiagramFocus,
} from './architecture-selection.ts';
import { Legend } from './diagram-legend.tsx';
import {
  CardNode,
  type DiagramNode,
  type DiagramReading,
  DiagramReadingContext,
  DomainCoreNode,
  HexagonNode,
} from './diagram-nodes.tsx';
import { DiagramToolbar, type Overlays } from './diagram-toolbar.tsx';
import {
  type ArchitectureLayout,
  hexagonId,
  type LaidOutEdge,
  type LaidOutNode,
} from './layout-architecture.ts';
import type { ModulePick } from './module-pick.tsx';
import classes from './architecture-diagram.module.css';

export interface ArchitectureDiagramProps {
  outline: ArchitectureOutline;
  layout: ArchitectureLayout;
  focus: DiagramFocus;
  onSelectElement: (id: string) => void;
  onClear?: () => void;
  selection?: ReactNode;
  centred?: { id: string } | null;
  types: TypeRing[];
  hiddenTypes: ReadonlySet<string>;
  onHideTypes: (hidden: ReadonlySet<string>) => void;
  legend?: boolean;
  drawing?: EdgeDrawing;
  onDrawing?: (drawing: EdgeDrawing) => void;
  onMenuOpened?: (opened: boolean) => void;
  modules?: ModulePick | null;
  headingOrder?: 2 | 3;
}

const REFIT_MS = 60;

const FIRST_DRAWING: EdgeDrawing = { orthogonal: true, animated: true };

const NODE_TYPES = {
  hexagon: HexagonNode,
  domainCore: DomainCoreNode,
  card: CardNode,
} satisfies Record<Kind['type'], unknown>;

const EDGE_TYPES = { floating: FloatingEdgeView, lane: LaneEdgeView };

export function ArchitectureDiagram({
  outline,
  layout,
  focus,
  onSelectElement,
  onClear,
  selection = null,
  centred = null,
  types,
  hiddenTypes,
  onHideTypes,
  legend: withLegend = true,
  drawing: given,
  onDrawing,
  onMenuOpened,
  modules = null,
  headingOrder = 3,
}: ArchitectureDiagramProps) {
  const [own, setOwn] = useState(FIRST_DRAWING);
  const drawing = given ?? own;
  const draw = onDrawing ?? setOwn;
  const [listShown, setListShown] = useState(true);
  useLetGoOnEscape(onClear !== undefined, onClear ?? NOTHING);
  const [overlays, setOverlays] = useState<Overlays>({
    checks: true,
    rules: false,
    changes: true,
  });
  const changeColour = useChangeColour();
  const scheme = useComputedColorScheme('light');
  const [flow, setFlow] = useState<ReactFlowInstance<DiagramNode, Edge> | null>(
    null,
  );
  const zoom = useCanvasZoom(flow);
  const frame = useRef<HTMLElement>(null);
  useEvenCtrlZoom(frame);
  const [picked, setPicked] = useState<string | null>(null);
  const findings = useMemo(
    () => findingsOf(outline, layout.nodes),
    [outline, layout],
  );
  const legend = useMemo(() => {
    const drawn = new Set(layout.nodes.map(({ kind }) => kind));
    return LEGEND.filter(({ kinds }) => kinds.some((kind) => drawn.has(kind)));
  }, [layout]);
  const pickedKinds = legend.find(({ label }) => label === picked)?.kinds;
  const nodes = useMemo<DiagramNode[]>(
    () =>
      layout.nodes.map((node) => ({
        id: node.id,
        type: KINDS[node.kind].type,
        position: { x: node.x, y: node.y },
        width: node.width,
        height: node.height,
        zIndex: isFrame(node.kind) ? 0 : 1,
        data: { node },
      })),
    [layout],
  );
  const clear = useMemo(() => clearOf(focus, layout.nodes), [focus, layout]);
  useEffect(() => {
    if (flow === null) return;
    const timer = setTimeout(
      () => void flow.fitView({ ...FIT, maxZoom: 1, duration: 300 }),
      REFIT_MS,
    );
    return () => clearTimeout(timer);
  }, [flow, layout]);
  useEffect(() => {
    if (centred === null || flow === null) return;
    const drawn = new Set(layout.nodes.map(({ id }) => id));
    centreOn(flow, [cardIdOf(centred.id, drawn), hexagonId(centred.id)]);
  }, [centred, flow, layout]);
  const reading = useMemo<DiagramReading>(
    () => ({
      focus,
      clear,
      findings,
      overlays,
      changeColour,
      pickedKinds,
      onSelect: onSelectElement,
      onLetGo: onClear,
    }),
    [
      focus,
      clear,
      findings,
      overlays,
      changeColour,
      pickedKinds,
      onSelectElement,
      onClear,
    ],
  );
  const edges = useMemo(() => {
    const kindAt = new Map(layout.nodes.map(({ id, kind }) => [id, kind]));
    const fadesAt = (id: string) => {
      const kind = kindAt.get(id);
      return kind !== undefined && fades(kind, pickedKinds);
    };
    const dimmedAt = (edge: LaidOutEdge) =>
      clear !== null &&
      !(clear.has(edge.source) && clear.has(edge.target)) &&
      !focus.selected.has(edge.source) &&
      !focus.selected.has(edge.target);
    const highlightedAt = (edge: LaidOutEdge) =>
      focus.selected.has(edge.source) || focus.selected.has(edge.target);
    return layout.edges.map((edge) =>
      architectureEdgeOf(
        edge,
        {
          highlighted: highlightedAt(edge),
          faded: fadesAt(edge.source) && fadesAt(edge.target),
          dimmed: dimmedAt(edge),
        },
        drawing,
      ),
    );
  }, [layout, pickedKinds, clear, focus, drawing]);

  return (
    <Stack gap={0} flex={1} className={classes.diagram}>
      <DiagramFrame
        toolbar={
          <DiagramToolbar
            types={types}
            hiddenTypes={hiddenTypes}
            onHideTypes={onHideTypes}
            overlays={overlays}
            onOverlays={setOverlays}
            unplaced={outline.unplaced}
            tools={
              <ToolbarOptions
                label="Edges"
                icon={IconRoute}
                title="How the edges run"
                onOpened={onMenuOpened}
                options={[
                  {
                    label: 'Orthogonal edges',
                    checked: drawing.orthogonal,
                    onChange: (orthogonal) => draw({ ...drawing, orthogonal }),
                  },
                  {
                    label: 'Animate edges',
                    checked: drawing.animated,
                    onChange: (animated) => draw({ ...drawing, animated }),
                  },
                ]}
              />
            }
          >
            <ZoomControls quiet {...zoom.controls} />
          </DiagramToolbar>
        }
      >
        {modules !== null && (
          <SideList
            title="Modules"
            order={headingOrder}
            entries={modules.entries}
            picked={modules.picked}
            onPick={modules.onPick}
            expanded={listShown}
            onToggle={() => setListShown((shown) => !shown)}
          />
        )}
        <Box
          ref={frame}
          component="section"
          pos="relative"
          flex={1}
          miw={0}
          aria-label="Hexagons of the design"
        >
          {layout.nodes.length === 0 ? (
            <Text c="dimmed" p="lg">
              This design places no building block in a module.
            </Text>
          ) : (
            <DiagramReadingContext.Provider value={reading}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={NODE_TYPES}
                edgeTypes={EDGE_TYPES}
                colorMode={scheme}
                fitView
                fitViewOptions={{ ...FIT, maxZoom: 1 }}
                {...CANVAS_FLOW}
                minZoom={0.2}
                maxZoom={2}
                nodesDraggable={false}
                onPaneClick={onClear}
                onInit={(instance) => {
                  setFlow(instance);
                  zoom.readZoom(instance);
                }}
                onMove={zoom.onMove}
                onMoveStart={zoom.onMoveStart}
                onMoveEnd={zoom.onMoveEnd}
              >
                {selection}
                <Background {...DOT_GRID} />
                {withLegend && (
                  <Legend entries={legend} picked={picked} onPick={setPicked} />
                )}
              </ReactFlow>
            </DiagramReadingContext.Provider>
          )}
        </Box>
      </DiagramFrame>
    </Stack>
  );
}

function findingsOf(
  outline: ArchitectureOutline,
  nodes: readonly LaidOutNode[],
) {
  const drawn = new Set(nodes.map(({ id }) => id));
  const found = new Map<string, { warnings: number; notes: number }>();
  for (const check of outline.checks) {
    if (check.level === 'pass') continue;
    const cards = new Set(check.elementIds.map((id) => cardIdOf(id, drawn)));
    for (const id of cards) {
      const counts = found.get(id) ?? { warnings: 0, notes: 0 };
      if (check.level === 'warning') counts.warnings += 1;
      else counts.notes += 1;
      found.set(id, counts);
    }
  }
  return found;
}

const NOTHING = () => {};
