import {
  IconFocusCentered,
  IconListDetails,
  IconRoute,
} from '@tabler/icons-react';
import {
  Background,
  type Edge,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import type { OutlineChange } from '#/features/design-docs/element-reader.ts';
import { Checkbox } from '#/shared/design-system/checkbox.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { addressOf } from '#/shared/model/element-id.ts';
import { CanvasToolbar, ToolbarOptions } from '#/shared/ui/canvas-toolbar.tsx';
import { DOT_GRID } from '#/shared/ui/diagram-canvas/canvas-background.ts';
import {
  CANVAS_FLOW,
  useCanvasZoom,
} from '#/shared/ui/diagram-canvas/canvas-flow.ts';
import { useLetGoOnEscape } from '#/shared/ui/diagram-canvas/canvas-keys.ts';
import { centreOn } from '#/shared/ui/diagram-canvas/centre-on.ts';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';
import { HiddenHandle } from '#/shared/ui/diagram-canvas/hidden-handle.tsx';
import {
  LaneEdgeView,
  lanePathOf,
} from '#/shared/ui/diagram-canvas/lane-edge.tsx';
import { useEvenCtrlZoom } from '#/shared/ui/diagram-canvas/use-even-ctrl-zoom.ts';
import { DiagramFrame } from '#/shared/ui/diagram-frame.tsx';
import {
  BevelFace,
  cardShapeClass,
  shapeOf,
} from '#/shared/ui/diagram-shapes.tsx';
import { measureText } from '#/shared/ui/mermaid-canvas/measure-text.ts';
import { SideList } from '#/shared/ui/side-list.tsx';
import { ZoomControls } from '#/shared/ui/zoom-controls.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import {
  type AroundRelation,
  callingBehaviorsOf,
  NO_BEHAVIORS,
  firstRelationOf,
  type RelationsAround,
  relationKindsOf,
  relationsAround,
} from '../../relations-around.ts';
import {
  DRAWN_RELATIONS,
  type DrawnRelationKind,
  elementSectionsOf,
  type Exploration,
  type ExploredElement,
  groupLabelOf,
  groupOf,
  kindWordOf,
} from '../../system-model-exploration.ts';
import { CanvasTooltips } from './canvas-tooltips.tsx';
import { DiagramDialog } from './diagram-dialog.tsx';
import { DiagramItems } from './diagram-trail.tsx';
import { edgeOf } from './exploration-edges.ts';
import type { Drawing } from './exploration-toolbar.tsx';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import { NODE_MENU } from './reach-menu.tsx';
import { EDGE_COLOR } from './relation-colors.ts';
import { DiagramThemeContext } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

const CARD = {
  narrowest: 160,
  widest: 460,
  padding: 60,
  height: 52,
  row: 16,
  column: 120,
} as const;

const LANES = {
  apart: 10,
  margin: 32,
  clear: 10,
  anchors: 12,
} as const;

type Place = { x: number; y: number; width: number };

const elementsWord = (count: number) =>
  count === 1 ? '1 element' : `${count} elements`;

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();
const SETTLES_MS = 220;

const NOTHING_AROUND = (
  id: string,
  elements: ReadonlyMap<string, ExploredElement>,
): RelationsAround => {
  const element = elements.get(id);
  return {
    elements: element === undefined ? [] : [{ element, column: 0 }],
    relations: [],
    reached: [],
  };
};

type CardState = 'selected' | 'related' | undefined;

type RelationCard = Node<
  {
    element: ExploredElement;
    owner: string | null;
    state: CardState;
    change: OutlineChange | undefined;
    onRead: (id: string) => void;
  },
  'card'
>;

const NODE_TYPES = { card: RelationCardView };

const EDGE_TYPES = { lane: LaneEdgeView };

export function RelationsModal({
  id: opened,
  exploration,
  elements,
  model,
  design,
  drawing,
  onDrawing,
  onShowOnExploration,
  onClose,
}: {
  id: string;
  exploration: Exploration;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  drawing: Drawing;
  onDrawing: (drawing: Drawing) => void;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const id = opened;
  const [pressed, setPressed] = useState<ExploredElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const calling = useMemo(
    () => callingBehaviorsOf(exploration, id),
    [exploration, id],
  );
  const [throughBehaviors, setThroughBehaviors] = useState(true);
  const behaviors = throughBehaviors ? calling : NO_BEHAVIORS;
  const kinds = useMemo(
    () => relationKindsOf(exploration, id, behaviors),
    [exploration, id, behaviors],
  );
  const [picked, setPicked] = useState<DrawnRelationKind | null>(null);
  const relation =
    picked !== null && kinds.includes(picked) ? picked : firstRelationOf(kinds);
  const [hidden, setHidden] = useState(NOTHING_HIDDEN);
  const [kindsShown, setKindsShown] = useState(true);
  const reachedBy = useMemo(
    () =>
      new Map(
        kinds.map((kind) => [
          kind,
          relationsAround(exploration, elements, id, kind, hidden, behaviors)
            .reached.length,
        ]),
      ),
    [exploration, elements, id, kinds, hidden, behaviors],
  );
  const [edgesOpen, setEdgesOpen] = useState(false);
  const around = useMemo(
    () =>
      relation === null
        ? NOTHING_AROUND(id, elements)
        : relationsAround(
            exploration,
            elements,
            id,
            relation,
            hidden,
            behaviors,
          ),
    [exploration, elements, id, relation, hidden, behaviors],
  );
  const groups = useMemo(
    () =>
      elementSectionsOf({ elements: around.reached }).flatMap(
        (section) => section.groups,
      ),
    [around],
  );
  const [readId, setReadId] = useState<string | null>(null);
  const read = readId === null ? undefined : elements.get(readId);
  const { folded, fold, unfold } = useDetailsFold(readId);
  useLetGoOnEscape(readId !== null, () => setReadId(null));
  const related = useMemo(() => {
    if (readId === null) return new Set<string>();
    return new Set(
      around.relations.flatMap(({ from, to }) =>
        from === readId ? [to] : to === readId ? [from] : [],
      ),
    );
  }, [around, readId]);
  const ownerOf = useCallback(
    (element: ExploredElement) =>
      element.kind === 'behavior' && element.container !== null
        ? (elements.get(element.container)?.name ?? null)
        : null,
    [elements],
  );
  const placed = useMemo(() => {
    const family = getComputedStyle(document.body).fontFamily;
    return placesOf(around, (element) => {
      const owner = ownerOf(element);
      return Math.max(
        measureText(element.name, `600 14px ${family}`),
        owner === null ? 0 : measureText(owner, `500 11px ${family}`),
      );
    });
  }, [around, ownerOf]);
  const nodes = useMemo<RelationCard[]>(
    () =>
      around.elements.map(({ element }) => ({
        id: element.id,
        type: 'card',
        position: placed.get(element.id) ?? { x: 0, y: 0 },
        width: placed.get(element.id)?.width ?? CARD.narrowest,
        height: CARD.height,
        draggable: false,
        data: {
          element,
          owner: ownerOf(element),
          state:
            element.id === readId
              ? 'selected'
              : related.has(element.id) ||
                  (readId === null && element.id === id)
                ? 'related'
                : undefined,
          change: design?.changes.get(element.id),
          onRead: setReadId,
        },
      })),
    [around, placed, readId, related, id, design, ownerOf],
  );
  const lanes = useMemo(
    () => lanesOf(around, placed, id, drawing.orthogonal),
    [around, placed, id, drawing.orthogonal],
  );
  const edges = useMemo<Edge[]>(
    () =>
      around.relations.map((relation) => ({
        ...relationEdgeOf(relation, readId, drawing.animated),
        type: 'lane',
        data: { path: lanes.get(relation.id) ?? '' },
      })),
    [around, readId, lanes, drawing.animated],
  );
  const [flow, setFlow] = useState<ReactFlowInstance<RelationCard> | null>(
    null,
  );
  const zoom = useCanvasZoom(flow);
  useEffect(() => {
    if (flow === null) return;
    const timer = setTimeout(
      () => void flow.fitView({ ...FIT, duration: 300 }),
      SETTLES_MS,
    );
    return () => clearTimeout(timer);
  }, [flow, around]);
  const canvas = useRef<HTMLDivElement>(null);
  useEvenCtrlZoom(canvas);
  const theme = useContext(DiagramThemeContext);
  const subject = elements.get(id);
  const name = `Relations of ${subject?.name ?? id}`;
  return (
    <DiagramDialog
      elements={elements}
      changes={design?.changes}
      onClose={onClose}
      closeOnEscape={readId === null && !edgesOpen}
    >
      <Menu
        opened={menuOpen && pressed !== null}
        onChange={setMenuOpen}
        {...NODE_MENU}
      >
        <Menu.ContextMenu>
          <DiagramFrame
            toolbar={
              <CanvasToolbar end={<ZoomControls quiet {...zoom.controls} />}>
                <ToolbarOptions
                  label="Edges"
                  icon={IconRoute}
                  title="How the edges run"
                  onOpened={setEdgesOpen}
                  options={[
                    {
                      label: 'Orthogonal edges',
                      checked: drawing.orthogonal,
                      onChange: (orthogonal) =>
                        onDrawing({ ...drawing, orthogonal }),
                    },
                    {
                      label: 'Animate edges',
                      checked: drawing.animated,
                      onChange: (animated) =>
                        onDrawing({ ...drawing, animated }),
                    },
                  ]}
                />
                {calling.size > 0 && (
                  <Checkbox
                    size="xs"
                    label="Calls of its behaviors"
                    checked={throughBehaviors}
                    onChange={(event) =>
                      setThroughBehaviors(event.currentTarget.checked)
                    }
                  />
                )}
                {groups.length > 0 && (
                  <Group
                    component="fieldset"
                    gap="md"
                    wrap="wrap"
                    className={classes.relationKinds}
                  >
                    <VisuallyHidden component="legend">
                      Kinds shown
                    </VisuallyHidden>
                    {groups.map(({ group, count }) => (
                      <Checkbox
                        key={group}
                        size="xs"
                        label={`${groupLabelOf(group)} · ${count}`}
                        checked={!hidden.has(group)}
                        onChange={(event) => {
                          const next = new Set(hidden);
                          if (event.currentTarget.checked) next.delete(group);
                          else next.add(group);
                          setHidden(next);
                        }}
                      />
                    ))}
                  </Group>
                )}
              </CanvasToolbar>
            }
            ref={canvas}
            role="presentation"
            className={`${classes.exploration} ${classes.relationsBody}`}
            onContextMenu={(event) => {
              const at =
                event.target instanceof Element &&
                event.target.closest('[data-part="details-dock"]') === null
                  ? event.target
                      .closest('.react-flow__node')
                      ?.getAttribute('data-id')
                  : undefined;
              setPressed(at == null ? null : (elements.get(at) ?? null));
            }}
          >
            {relation !== null && (
              <SideList
                title="Relations"
                entries={DRAWN_RELATIONS.filter(({ kind }) =>
                  kinds.includes(kind),
                ).map(({ kind, label }) => ({
                  id: kind,
                  name: label,
                  icon: (
                    <span
                      className={classes.relationSwatch}
                      style={{ background: EDGE_COLOR[kind] }}
                    />
                  ),
                  note: elementsWord(reachedBy.get(kind) ?? 0),
                }))}
                picked={relation}
                onPick={(kind) =>
                  setPicked(kinds.find((each) => each === kind) ?? relation)
                }
                expanded={kindsShown}
                onToggle={() => setKindsShown((shown) => !shown)}
              />
            )}
            <div
              className={`${classes.relationsCanvas} ${theme.className}`}
              data-diagram-theme={theme.id}
            >
              <ReactFlow
                {...CANVAS_FLOW}
                nodes={nodes}
                edges={edges}
                nodeTypes={NODE_TYPES}
                edgeTypes={EDGE_TYPES}
                onInit={(instance) => {
                  setFlow(instance);
                  zoom.readZoom(instance);
                }}
                onMove={zoom.onMove}
                onMoveStart={zoom.onMoveStart}
                onMoveEnd={zoom.onMoveEnd}
                onPaneClick={() => setReadId(null)}
                onNodeClick={(_, node) => setReadId(node.id)}
                fitView
                fitViewOptions={FIT}
                minZoom={0.1}
                nodesDraggable={false}
                aria-label={name}
              >
                <Background {...DOT_GRID} />
                {read !== undefined && (
                  <DetailsDock
                    folded={folded}
                    onUnfold={unfold}
                    subject={read.name}
                  >
                    <InHandPanel
                      key={read.id}
                      id={read.id}
                      model={model}
                      design={design}
                      eyebrow={kindWordOf(read)}
                      title={read.name}
                      onSelectElement={(picked) => {
                        setReadId(picked);
                        if (flow !== null && placed.has(picked))
                          centreOn(flow, [picked]);
                      }}
                      onMinimize={fold}
                    />
                  </DetailsDock>
                )}
              </ReactFlow>
              <CanvasTooltips within={canvas} dragging={false} />
            </div>
          </DiagramFrame>
        </Menu.ContextMenu>
        {pressed !== null && (
          <Menu.Dropdown>
            <Menu.Label>{pressed.name}</Menu.Label>
            <Menu.Item
              leftSection={
                <IconListDetails size={14} stroke={1.8} aria-hidden />
              }
              onClick={() => setReadId(pressed.id)}
            >
              Show details
            </Menu.Item>
            <Menu.Divider />
            <DiagramItems id={pressed.id} current={{ kind: 'relations', id }} />
            <Menu.Divider />
            <Menu.Item
              leftSection={
                <IconFocusCentered size={14} stroke={1.8} aria-hidden />
              }
              onClick={() => onShowOnExploration(pressed.id)}
            >
              Show on the exploration
            </Menu.Item>
          </Menu.Dropdown>
        )}
      </Menu>
    </DiagramDialog>
  );
}

function RelationCardView({ data }: NodeProps<RelationCard>) {
  const { element, owner, state, change, onRead } = data;
  const shape = shapeOf(element.kind, element.pattern);
  return (
    <div
      className={classes.holder}
      data-kind={element.kind}
      data-pattern={element.pattern}
      data-change={change}
      data-standing={state}
    >
      <HiddenHandle type="target" position={Position.Left} />
      <UnstyledButton
        className={`${classes.card} ${classes.readOnlyCard} ${cardShapeClass}`}
        data-shape={shape}
        data-part="card"
        data-kind={element.kind}
        data-pattern={element.pattern}
        data-state={state}
        aria-pressed={state === 'selected'}
        aria-label={`${element.name}, ${kindWordOf(element)}${change === undefined ? '' : `, ${change}`}`}
        data-element-tip={addressOf(element.id)}
        data-element-kind={groupLabelOf(groupOf(element))}
        onClick={() => onRead(element.id)}
      >
        {shape === 'bevel' && <BevelFace />}
        <span className={classes.nameLine} data-part="name">
          <KindIcon kind={element.kind} pattern={element.pattern} size={16} />
          <span className={classes.relationWords}>
            {owner !== null && (
              <Text
                component="span"
                className={classes.relationOwner}
                fz={11}
                truncate
              >
                {owner}
              </Text>
            )}
            <Text
              component="span"
              className={classes.name}
              fz="sm"
              fw={600}
              truncate
            >
              {element.name}
            </Text>
          </span>
        </span>
      </UnstyledButton>
      <HiddenHandle type="source" position={Position.Right} />
    </div>
  );
}

function relationEdgeOf(
  { id, kind, from, to, both }: AroundRelation,
  readId: string | null,
  animated: boolean,
): Edge {
  const touches = readId !== null && (from === readId || to === readId);
  const edge = edgeOf(
    { id, kind, source: from, target: to },
    {
      orthogonal: true,
      animated,
      worded: false,
      highlight:
        readId === null ? undefined : touches ? 'highlighted' : 'faded',
      zIndex: touches ? 1 : 0,
    },
  );
  return both ? { ...edge, markerStart: edge.markerEnd } : edge;
}

function lanesOf(
  { elements, relations }: RelationsAround,
  places: ReadonlyMap<string, Place>,
  hub: string,
  orthogonal: boolean,
): ReadonlyMap<string, string> {
  const at = places.get(hub);
  if (at === undefined) return new Map();
  const columnOf = new Map(
    elements.map(({ element, column }) => [element.id, column]),
  );
  const middleOf = (place: Place) => place.y + CARD.height / 2;
  const paths = new Map<string, string>();
  for (const side of [1, -1]) {
    const here = relations
      .map((relation) => {
        const other = relation.from === hub ? relation.to : relation.from;
        return { relation, other, place: places.get(other) };
      })
      .filter(
        (each): each is typeof each & { place: Place } =>
          each.place !== undefined && columnOf.get(each.other) === side,
      )
      .sort((a, b) => a.place.y - b.place.y);
    const room = CARD.height - 2 * LANES.anchors;
    const anchored = here.map((each, index) => {
      const hubY =
        here.length === 1
          ? middleOf(at)
          : at.y + LANES.anchors + (room * index) / (here.length - 1);
      return { ...each, hubY, otherY: middleOf(each.place) };
    });
    const byReach = [...anchored].sort(
      (a, b) => Math.abs(b.otherY - b.hubY) - Math.abs(a.otherY - a.hubY),
    );
    const hubX =
      side === 1 ? at.x + at.width + LANES.clear : at.x - LANES.clear;
    byReach.forEach((each, lane) => {
      const otherX =
        side === 1
          ? each.place.x - LANES.clear
          : each.place.x + each.place.width + LANES.clear;
      const laneX =
        hubX + side * (LANES.margin - LANES.clear + lane * LANES.apart);
      const hubEnd = { x: hubX, y: each.hubY };
      const otherEnd = { x: otherX, y: each.otherY };
      const [source, target] =
        each.relation.from === hub ? [hubEnd, otherEnd] : [otherEnd, hubEnd];
      paths.set(
        each.relation.id,
        lanePathOf(source, target, laneX, orthogonal),
      );
    });
  }
  return paths;
}

function placesOf(
  {
    elements,
    relations,
  }: {
    elements: readonly { element: ExploredElement; column: number }[];
    relations: readonly AroundRelation[];
  },
  labelWidthOf: (element: ExploredElement) => number,
): ReadonlyMap<string, Place> {
  const byColumn = new Map<number, string[]>();
  const columnOf = new Map<string, number>();
  for (const { element, column } of elements) {
    byColumn.set(column, [...(byColumn.get(column) ?? []), element.id]);
    columnOf.set(element.id, column);
  }
  const nameOf = new Map(
    elements.map(({ element }) => [element.id, element.name]),
  );
  const rowOf = new Map<string, number>();
  const order = (column: number) => {
    const ids = byColumn.get(column) ?? [];
    const nearer = column > 0 ? column - 1 : column + 1;
    const weight = (at: string) => {
      const rows = relations.flatMap(({ from, to }) => {
        const other = from === at ? to : to === at ? from : null;
        return other !== null && columnOf.get(other) === nearer
          ? [rowOf.get(other) ?? 0]
          : [];
      });
      return rows.length === 0
        ? 0
        : rows.reduce((sum, row) => sum + row, 0) / rows.length;
    };
    const sorted = [...ids].sort(
      (a, b) =>
        weight(a) - weight(b) ||
        (nameOf.get(a) ?? '').localeCompare(nameOf.get(b) ?? ''),
    );
    sorted.forEach((at, index) =>
      rowOf.set(at, index - (sorted.length - 1) / 2),
    );
  };
  order(0);
  const columns = [...byColumn.keys()];
  for (
    let step = 1;
    columns.some((column) => Math.abs(column) >= step);
    step++
  ) {
    order(step);
    order(-step);
  }
  const widthOf = new Map<number, number>();
  for (const { element, column } of elements)
    widthOf.set(
      column,
      Math.max(
        widthOf.get(column) ?? CARD.narrowest,
        Math.min(CARD.widest, labelWidthOf(element) + CARD.padding),
      ),
    );
  const gapOf = (column: number) =>
    Math.max(
      CARD.column,
      2 * LANES.margin +
        ((byColumn.get(column)?.length ?? 1) - 1) * LANES.apart,
    );
  const xOf = new Map<number, number>([[0, 0]]);
  for (let column = 1; widthOf.has(column); column++)
    xOf.set(
      column,
      xOf.get(column - 1)! + widthOf.get(column - 1)! + gapOf(column),
    );
  for (let column = -1; widthOf.has(column); column--)
    xOf.set(
      column,
      xOf.get(column + 1)! - gapOf(column) - widthOf.get(column)!,
    );
  return new Map(
    elements.map(({ element, column }) => [
      element.id,
      {
        x: xOf.get(column) ?? 0,
        y: (rowOf.get(element.id) ?? 0) * (CARD.height + CARD.row),
        width: widthOf.get(column) ?? CARD.narrowest,
      },
    ]),
  );
}
