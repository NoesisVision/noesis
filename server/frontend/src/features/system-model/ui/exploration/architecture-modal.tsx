import { IconFocusCentered, IconListDetails } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import {
  ArchitectureDiagram,
  architectureOf,
  buildingBlockTypesOf,
  focusOf,
  layoutOctagon,
  useModulePick,
  withChanges,
  withoutTypes,
} from '#/features/design-docs/architecture-reader.ts';
import type { OutlineChange } from '#/features/design-docs/element-reader.ts';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { MermaidViewer } from '#/shared/ui/mermaid-viewer.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import {
  type ExploredElement,
  kindWordOf,
} from '../../system-model-exploration.ts';
import { DiagramItems, useBack, useDiagramTrail } from './diagram-trail.tsx';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import { NODE_MENU } from './reach-menu.tsx';
import classes from './exploration.module.css';

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

const NO_CHANGES: ReadonlyMap<string, OutlineChange> = new Map();

interface Drawing {
  orthogonal: boolean;
  animated: boolean;
}

export function ArchitectureModal({
  id,
  elements,
  model,
  design,
  drawing,
  onDrawing,
  onShowOnExploration,
  onClose,
}: {
  id: string;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  drawing: Drawing;
  onDrawing: (drawing: Drawing) => void;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const [pressed, setPressed] = useState<ExploredElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const back = useBack();
  const { onMove } = useDiagramTrail();
  const [edgesOpen, setEdgesOpen] = useState(false);
  const outline = useMemo(
    () =>
      withChanges(
        { ...architectureOf(model), unplaced: [] },
        design?.changes ?? NO_CHANGES,
      ),
    [model, design],
  );
  const [readId, setReadId] = useState<string | null>(null);
  const following = useMemo(() => (readId === null ? [] : [readId]), [readId]);
  const { shown, pick } = useModulePick(outline.hexagons, following, id);
  const types = useMemo(() => buildingBlockTypesOf(shown), [shown]);
  const [hiddenTypes, setHiddenTypes] = useState(NOTHING_HIDDEN);
  const layout = useMemo(
    () => layoutOctagon(withoutTypes(shown, hiddenTypes)),
    [shown, hiddenTypes],
  );
  const [centred, setCentred] = useState<{ id: string } | null>(null);
  const focus = useMemo(
    () =>
      focusOf(
        readId === null ? null : { kind: 'element', id: readId },
        layout.nodes,
      ),
    [readId, layout],
  );
  const { folded, fold, unfold } = useDetailsFold(readId);
  const read = readId === null ? undefined : elements.get(readId);
  const module = shown[0]?.module;
  const name = `Architecture of ${module?.name ?? elements.get(id)?.name ?? id}`;
  return (
    <MermaidViewer
      name={name}
      back={back}
      opened
      onClose={onClose}
      closeOnEscape={readId === null && !edgesOpen && !menuOpen}
    >
      {outline.hexagons.length === 0 ? (
        <Text c="dimmed">
          Nothing in the model is drawn on the architecture: it has no building
          blocks of a known type.
        </Text>
      ) : (
        <Menu
          opened={menuOpen && pressed !== null}
          onChange={setMenuOpen}
          {...NODE_MENU}
        >
          <Menu.ContextMenu>
            <div
              role="presentation"
              className={classes.architectureBody}
              onContextMenu={(event) => {
                const at =
                  event.target instanceof Element &&
                  event.target.closest('[data-part="details-dock"]') === null
                    ? event.target
                        .closest('.react-flow__node')
                        ?.getAttribute('data-id')
                    : undefined;
                setPressed(
                  at == null ? null : (elements.get(elementOf(at)) ?? null),
                );
              }}
            >
              <ArchitectureDiagram
                outline={outline}
                layout={layout}
                focus={focus}
                onSelectElement={setReadId}
                centred={centred}
                legend={false}
                drawing={drawing}
                onDrawing={onDrawing}
                onMenuOpened={setEdgesOpen}
                modules={
                  pick === null
                    ? null
                    : {
                        ...pick,
                        onPick: (module) => {
                          pick.onPick(module);
                          onMove(module);
                        },
                      }
                }
                onClear={readId === null ? undefined : () => setReadId(null)}
                selection={
                  read === undefined ? null : (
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
                          setCentred({ id: picked });
                        }}
                        onMinimize={fold}
                      />
                    </DetailsDock>
                  )
                }
                types={types}
                hiddenTypes={hiddenTypes}
                onHideTypes={setHiddenTypes}
              />
            </div>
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
              <DiagramItems
                id={pressed.id}
                current={{
                  kind: 'architecture',
                  id: shown[0]?.module.id ?? id,
                }}
              />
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
      )}
    </MermaidViewer>
  );
}

const FRAME = /^(hexagon|application|core):/;

const elementOf = (nodeId: string) => nodeId.replace(FRAME, '');
