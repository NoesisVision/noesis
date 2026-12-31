import { IconFocusCentered, IconListDetails } from '@tabler/icons-react';
import {
  Background,
  type Node,
  ReactFlow,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RulePanel } from '#/features/design-docs/element-reader.ts';
import { Menu } from '#/shared/design-system/menu.tsx';
import { CanvasToolbar } from '#/shared/ui/canvas-toolbar.tsx';
import { DOT_GRID } from '#/shared/ui/diagram-canvas/canvas-background.ts';
import {
  CANVAS_FLOW,
  useCanvasZoom,
} from '#/shared/ui/diagram-canvas/canvas-flow.ts';
import {
  IN_A_DIALOG,
  useLetGoOnEscape,
} from '#/shared/ui/diagram-canvas/canvas-keys.ts';
import { DOCK_ROOM } from '#/shared/ui/diagram-canvas/centre-on.ts';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';
import { useEvenCtrlZoom } from '#/shared/ui/diagram-canvas/use-even-ctrl-zoom.ts';
import { DiagramFrame } from '#/shared/ui/diagram-frame.tsx';
import { ZoomControls } from '#/shared/ui/zoom-controls.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { type GovernedRules, governedRuleOf } from '../../governed-rules.ts';
import {
  type ExploredElement,
  kindWordOf,
} from '../../system-model-exploration.ts';
import { CanvasTooltips } from './canvas-tooltips.tsx';
import { DiagramDialog } from './diagram-dialog.tsx';
import { DiagramItems, type DiagramStop } from './diagram-trail.tsx';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import type { PictureReading } from './picture-face.tsx';
import { NODE_MENU } from './reach-menu.tsx';
import { DiagramThemeContext } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

const FULL_SIZE = { ...FIT, maxZoom: 1 };
const FULL_SIZE_BESIDE_THE_DOCK = {
  maxZoom: 1,
  padding: { x: FIT.padding, y: FIT.padding, right: `${DOCK_ROOM}px` },
} as const;
const SETTLES_MS = 220;

type Picture = Node<Record<string, never>, 'picture'>;

const PictureContext = createContext<ReactNode>(null);

const NODE_TYPES = { picture: PictureView };

function PictureView() {
  return useContext(PictureContext);
}

export function PictureDialog({
  stop,
  name,
  opened,
  shape,
  elements,
  model,
  design,
  rules,
  toolbar,
  side,
  children,
  onShowOnExploration,
  onClose,
}: {
  stop: DiagramStop;
  name: string;
  opened: string | null;
  shape: string;
  elements: ReadonlyMap<string, ExploredElement>;
  rules?: GovernedRules;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  toolbar?: ReactNode;
  side?: ReactNode;
  children: (reading: PictureReading) => ReactNode;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const [pressed, setPressed] = useState<ExploredElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [readId, setReadId] = useState(opened);
  const [shown, setShown] = useState(stop.id);
  if (shown !== stop.id) {
    setShown(stop.id);
    setReadId(opened);
  }
  const read = readId === null ? undefined : elements.get(readId);
  const rule =
    readId === null || rules === undefined
      ? undefined
      : governedRuleOf(rules, readId);
  const { folded, fold, unfold } = useDetailsFold(readId);
  useLetGoOnEscape(readId !== null, () => setReadId(null), IN_A_DIALOG);
  const nodes = useMemo<Picture[]>(
    () => [
      {
        id: stop.id,
        type: 'picture',
        position: { x: 0, y: 0 },
        draggable: false,
        data: {},
      },
    ],
    [stop.id],
  );
  const [flow, setFlow] = useState<ReactFlowInstance<Picture> | null>(null);
  const fit = opened === null ? FULL_SIZE : FULL_SIZE_BESIDE_THE_DOCK;
  const zoom = useCanvasZoom(flow, fit);
  useEffect(() => {
    if (flow === null) return;
    const timer = setTimeout(
      () => void flow.fitView({ ...fit, duration: 300 }),
      SETTLES_MS,
    );
    return () => clearTimeout(timer);
  }, [flow, fit, stop.id, shape]);
  const canvas = useRef<HTMLDivElement>(null);
  useEvenCtrlZoom(canvas);
  const theme = useContext(DiagramThemeContext);
  return (
    <DiagramDialog
      elements={elements}
      changes={design?.changes}
      onClose={onClose}
      closeOnEscape={readId === null}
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
                {toolbar}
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
                      .closest('[data-element]')
                      ?.getAttribute('data-element')
                  : undefined;
              setPressed(at == null ? null : (elements.get(at) ?? null));
            }}
          >
            {side}
            <div
              className={`${classes.relationsCanvas} ${theme.className}`}
              data-diagram-theme={theme.id}
            >
              <PictureContext.Provider
                value={children({
                  selected: readId,
                  changes: design?.changes,
                  onRead: setReadId,
                })}
              >
                <ReactFlow
                  {...CANVAS_FLOW}
                  nodes={nodes}
                  nodeTypes={NODE_TYPES}
                  onInit={(instance) => {
                    setFlow(instance);
                    zoom.readZoom(instance);
                  }}
                  onMove={zoom.onMove}
                  onMoveStart={zoom.onMoveStart}
                  onMoveEnd={zoom.onMoveEnd}
                  onPaneClick={() => setReadId(null)}
                  fitView
                  fitViewOptions={fit}
                  minZoom={0.1}
                  nodesDraggable={false}
                  aria-label={name}
                >
                  <Background {...DOT_GRID} />
                  {read !== undefined ? (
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
                        onSelectElement={setReadId}
                        onMinimize={fold}
                      />
                    </DetailsDock>
                  ) : (
                    rule !== undefined && (
                      <DetailsDock
                        folded={folded}
                        onUnfold={unfold}
                        subject={rule.name}
                      >
                        <RulePanel
                          key={rule.id}
                          id={rule.id}
                          document={model}
                          onSelectElement={setReadId}
                          onMinimize={fold}
                        />
                      </DetailsDock>
                    )
                  )}
                </ReactFlow>
              </PictureContext.Provider>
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
            <DiagramItems id={pressed.id} current={stop} />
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
