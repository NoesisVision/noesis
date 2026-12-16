import {
  IconAlertTriangle,
  IconArrowAutofitHeight,
  IconArrowLeft,
  IconFocusCentered,
  IconFold,
  IconFoldDown,
  IconListDetails,
} from '@tabler/icons-react';
import { useReactFlow } from '@xyflow/react';
import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import { Switch } from '#/shared/design-system/switch.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { addressOf } from '#/shared/model/element-id.ts';
import { centreOn } from '#/shared/ui/diagram-canvas/centre-on.ts';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { measureText } from '#/shared/ui/mermaid-canvas/measure-text.ts';
import { MermaidCanvas } from '#/shared/ui/mermaid-canvas/mermaid-canvas.tsx';
import { sequenceOf } from '#/shared/ui/mermaid-canvas/mermaid-sequence.ts';
import { MermaidViewer } from '#/shared/ui/mermaid-viewer.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import {
  type CallIndex,
  callSequenceOf,
  foldOf,
  lifelineOf,
  type Lifelines,
  SEQUENCE_LIMITS,
} from '../../call-sequence.ts';
import {
  type ExploredElement,
  groupLabelOf,
  kindWordOf,
} from '../../system-model-exploration.ts';
import {
  ENTRY_FRAME,
  lineIdOf,
  sequenceDbOf,
} from './call-sequence-diagram.ts';
import { CanvasTooltips } from './canvas-tooltips.tsx';
import { EntrySidebar, EVERY_ENTRY } from './entry-sidebar.tsx';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import { NODE_MENU } from './reach-menu.tsx';
import classes from './exploration.module.css';

const LIFELINES = [
  { value: 'block', label: 'Blocks' },
  { value: 'module', label: 'Modules' },
] satisfies { value: Lifelines; label: string }[];

const LANE = 'p:';

const nameOf = (
  elements: ReadonlyMap<string, ExploredElement>,
  id: string,
): string => {
  const element = elements.get(id);
  if (element === undefined) return id;
  const holder =
    element.kind === 'behavior' && element.container !== null
      ? elements.get(element.container)
      : undefined;
  return holder === undefined ? element.name : `${holder.name}.${element.name}`;
};

const NOTHING_OPEN: ReadonlySet<string> = new Set();
const NOTHING_IN_HAND: readonly string[] = [];

export function CallSequenceModal({
  id,
  calls,
  elements,
  model,
  design,
  onClose,
  onShowOnExploration,
}: {
  id: string;
  calls: CallIndex;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  onClose: () => void;
  onShowOnExploration: (id: string) => void;
}) {
  const [lifelines, setLifelines] = useState<Lifelines>('block');
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState(NOTHING_OPEN);
  const whole = useMemo(
    () => callSequenceOf(calls, elements, id, lifelines),
    [calls, elements, id, lifelines],
  );
  const [hand, setHand] = useState(NOTHING_IN_HAND);
  const [readId, setReadId] = useState<string | null>(null);
  const read = readId === null ? undefined : elements.get(readId);
  const details = useDetailsFold(read?.id ?? null);
  const selected = useMemo(
    () =>
      readId === null ? hand : [LANE + lifelineOf(elements, readId, lifelines)],
    [readId, hand, elements, lifelines],
  );
  const onSelect = useCallback((ids: readonly string[]) => {
    const [only] = ids;
    setHand(ids);
    setReadId(
      ids.length === 1 && only!.startsWith(LANE)
        ? only!.slice(LANE.length)
        : null,
    );
  }, []);
  const [entry, setEntry] = useState<string | null>(null);
  const [entriesShown, setEntriesShown] = useState(true);
  const pickEntry = (picking: string) => {
    setEntry(picking);
    setHand(NOTHING_IN_HAND);
    setAll(false);
    setOpened(NOTHING_OPEN);
  };
  const picked =
    entry === EVERY_ENTRY || whole.runs.length < 2
      ? EVERY_ENTRY
      : whole.runs.some((run) => run.entry === entry)
        ? entry!
        : whole.runs[0]!.entry;
  const sequence = useMemo(
    () =>
      picked === EVERY_ENTRY
        ? whole
        : {
            ...whole,
            runs: whole.runs.filter((run) => run.entry === picked),
            cut: whole.runs.some((run) => run.entry === picked && run.cut),
          },
    [whole, picked],
  );
  const folded = useMemo(
    () => foldOf(sequence, all ? 'all' : opened),
    [sequence, all, opened],
  );
  const showsAll = folded.shown === folded.total;
  const everyFold = useMemo(
    () =>
      foldOf(sequence, NOTHING_OPEN).runs.flatMap(({ items }) =>
        items.flatMap((item) => (item.kind === 'fold' ? [item.fold.id] : [])),
      ),
    [sequence],
  );
  const folds = everyFold.length > 0;
  const foldIds = useMemo(() => new Set(everyFold), [everyFold]);
  const drawn = useMemo(() => {
    const { db, through } = sequenceDbOf(
      folded,
      (entry) => nameOf(elements, entry),
      sequence.through,
    );
    const laid = sequenceOf(db, measureText);
    return laid === null
      ? null
      : { ...laid, marked: new Set([...through, LANE + sequence.through]) };
  }, [folded, sequence.through, elements]);
  const openFold = useCallback(
    (fold: string) => setOpened((now) => new Set([...now, fold])),
    [],
  );
  const closeFold = useCallback(
    (band: string) => {
      const fold = band.replace(/:band$/, '');
      setOpened(
        (now) =>
          new Set([...(all ? everyFold : now)].filter((id) => id !== fold)),
      );
      setAll(false);
    },
    [all, everyFold],
  );
  const subject = nameOf(elements, id);
  const name = `Calls through ${subject}`;
  const callees = useMemo(
    () =>
      new Map(
        sequence.runs.flatMap(({ start, calls: made }) =>
          [start, ...made].map(
            (call) => [lineIdOf(call), call.callee] as const,
          ),
        ),
      ),
    [sequence],
  );
  const sections = useMemo(() => {
    const byLine = new Map<string, string>();
    for (const { calls: made } of sequence.runs) {
      let first: string | null = null;
      for (const call of made) {
        first = call.kept ? null : (first ?? `fold:${call.id}`);
        if (first !== null) byLine.set(lineIdOf(call), first);
      }
    }
    return byLine;
  }, [sequence]);
  const openFolds = useMemo(() => {
    const closed = new Set(
      folded.runs.flatMap(({ items }) =>
        items.flatMap((item) => (item.kind === 'fold' ? [item.fold.id] : [])),
      ),
    );
    return new Set(everyFold.filter((fold) => !closed.has(fold)));
  }, [folded, everyFold]);
  const foldAll = useCallback(() => {
    setAll(false);
    setOpened(NOTHING_OPEN);
  }, []);
  const elementOf = useCallback(
    (drawn: string) => {
      const at = drawn.startsWith(LANE)
        ? drawn.slice(LANE.length)
        : callees.get(drawn);
      const element = at === undefined ? undefined : elements.get(at);
      return element === undefined
        ? undefined
        : {
            icon: (
              <KindIcon
                kind={element.kind}
                pattern={element.pattern}
                size={16}
              />
            ),
            tip: addressOf(element.id),
            kind: groupLabelOf(element.pattern ?? element.kind),
          };
    },
    [elements, callees],
  );
  const canvas = useRef<HTMLDivElement>(null);
  return (
    <MermaidViewer
      name={name}
      opened
      onClose={onClose}
      closeOnEscape={selected.length === 0}
    >
      <Group gap="lg" wrap="wrap">
        <SegmentedControl
          aria-label="Lifelines"
          value={lifelines}
          onChange={(value) => setLifelines(value as Lifelines)}
          data={LIFELINES}
        />
        {folds && (
          <Switch
            label="Show all"
            checked={showsAll}
            onChange={(event) => {
              setAll(event.currentTarget.checked);
              setOpened(NOTHING_OPEN);
            }}
          />
        )}
        {sequence.cut && (
          <Group component="output" gap={6} wrap="nowrap">
            <IconAlertTriangle
              size={16}
              stroke={1.8}
              color="var(--noesis-secondary-text)"
              aria-hidden
            />
            <Text size="sm" c="var(--noesis-secondary-text)">
              Cut short: calls are followed {SEQUENCE_LIMITS.depth} deep, and{' '}
              {SEQUENCE_LIMITS.calls} at most are drawn from each entry point.
            </Text>
          </Group>
        )}
        <SequenceKey subject={subject} />
      </Group>
      {drawn !== null && (
        <div className={classes.sequenceBody}>
          {whole.runs.length > 1 && (
            <EntrySidebar
              entries={whole.runs.map(({ entry: from, calls: made }) => ({
                id: from,
                name: nameOf(elements, from),
                icon: (
                  <KindIcon
                    kind={elements.get(from)?.kind ?? 'behavior'}
                    pattern={elements.get(from)?.pattern}
                    size={16}
                  />
                ),
                calls: made.length,
              }))}
              picked={picked}
              onPick={pickEntry}
              expanded={entriesShown}
              onToggle={() => setEntriesShown((shown) => !shown)}
            />
          )}
          <div ref={canvas} className={classes.sequenceCanvas}>
            <ExplorationMenu
              pressOn={(event) => ({
                subject: subjectOf(event.target, elements, callees),
                ...sectionOf(event, sections, openFolds, foldIds),
              })}
              onShow={onShowOnExploration}
              onRead={setReadId}
              onFold={(fold) => closeFold(fold)}
              onExpand={openFold}
              onFoldAll={openFolds.size > 0 ? foldAll : null}
              onPick={
                picked === EVERY_ENTRY
                  ? (frame) => {
                      if (!frame.startsWith(ENTRY_FRAME)) return;
                      pickEntry(frame.slice(ENTRY_FRAME.length));
                      setEntriesShown(true);
                    }
                  : null
              }
            >
              <MermaidCanvas
                key={lifelines}
                graph={drawn.graph}
                layout={drawn.layout}
                marked={drawn.marked}
                selected={selected}
                onSelect={onSelect}
                details={
                  read === undefined ? undefined : (
                    <SequenceDetails
                      element={read}
                      model={model}
                      design={design}
                      fold={details}
                      laneOf={(id) =>
                        LANE + lifelineOf(elements, id, lifelines)
                      }
                      onRead={setReadId}
                    />
                  )
                }
                onOpenFold={openFold}
                onCloseFold={closeFold}
                {...(picked === EVERY_ENTRY
                  ? {}
                  : {
                      corner: (
                        <Button
                          variant="subtle"
                          color="gray"
                          size="compact-sm"
                          leftSection={<IconArrowLeft size={14} aria-hidden />}
                          onClick={() => pickEntry(EVERY_ENTRY)}
                        >
                          All {whole.runs.length} entry points
                        </Button>
                      ),
                    })}
                eases
                elementOf={elementOf}
                name={name}
                fullScreen
              />
            </ExplorationMenu>
            <CanvasTooltips within={canvas} dragging={false} />
          </div>
        </div>
      )}
    </MermaidViewer>
  );
}

function SequenceDetails({
  element,
  model,
  design,
  fold: { folded, fold, unfold },
  laneOf,
  onRead,
}: {
  element: ExploredElement;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  fold: ReturnType<typeof useDetailsFold>;
  laneOf: (id: string) => string;
  onRead: (id: string) => void;
}) {
  const flow = useReactFlow();
  return (
    <DetailsDock folded={folded} onUnfold={unfold} subject={element.name}>
      <InHandPanel
        key={element.id}
        id={element.id}
        model={model}
        design={design}
        eyebrow={kindWordOf(element)}
        title={element.name}
        onSelectElement={(id) => {
          onRead(id);
          centreOn(flow, [laneOf(id)]);
        }}
        onMinimize={fold}
      />
    </DetailsDock>
  );
}

type Subject = { id: string; name: string };

function subjectOf(
  target: EventTarget,
  elements: ReadonlyMap<string, ExploredElement>,
  callees: ReadonlyMap<string, string>,
): Subject | null {
  if (!(target instanceof Element)) return null;
  const line =
    target.closest('[data-line]')?.getAttribute('data-line') ??
    target.closest('.react-flow__edge')?.getAttribute('data-id');
  const box = target.closest('.react-flow__node')?.getAttribute('data-id');
  const id =
    line != null
      ? callees.get(line)
      : box?.startsWith(LANE)
        ? box.slice(LANE.length)
        : undefined;
  const name = id === undefined ? undefined : elements.get(id)?.name;
  return id === undefined || name === undefined ? null : { id, name };
}

function sectionOf(
  event: MouseEvent,
  sections: ReadonlyMap<string, string>,
  open: ReadonlySet<string>,
  folds: ReadonlySet<string>,
): Pick<Press, 'section' | 'closed'> {
  const none = { section: null, closed: null };
  const target = event.target instanceof Element ? event.target : null;
  const line =
    target?.closest('[data-line]')?.getAttribute('data-line') ??
    target?.closest('.react-flow__edge')?.getAttribute('data-id');
  const byLine = line == null ? undefined : sections.get(line);
  if (byLine !== undefined)
    return open.has(byLine) ? { section: byLine, closed: null } : none;
  const read = (fold: string) =>
    open.has(fold)
      ? { section: fold, closed: null }
      : folds.has(fold)
        ? { section: null, closed: fold }
        : none;
  const box = target?.closest('.react-flow__node')?.getAttribute('data-id');
  if (box != null && folds.has(box)) return read(box);
  const canvas = target?.closest('.react-flow');
  for (const band of canvas?.querySelectorAll('.react-flow__node') ?? []) {
    const fold = band
      .getAttribute('data-id')
      ?.match(/^(.*):band(?::title)?$/)?.[1];
    if (fold === undefined || !folds.has(fold)) continue;
    const { left, right, top, bottom } = band.getBoundingClientRect();
    if (
      event.clientX >= left &&
      event.clientX <= right &&
      event.clientY >= top &&
      event.clientY <= bottom
    )
      return read(fold);
  }
  return none;
}

type Press = {
  subject: Subject | null;
  section: string | null;
  closed: string | null;
};

function ExplorationMenu({
  pressOn,
  onShow,
  onRead,
  onFold,
  onExpand,
  onFoldAll,
  onPick,
  children,
}: {
  pressOn: (event: MouseEvent) => Press;
  onShow: (id: string) => void;
  onRead: (id: string) => void;
  onFold: (fold: string) => void;
  onExpand: (fold: string) => void;
  onFoldAll: (() => void) | null;
  onPick: ((id: string) => void) | null;
  children: ReactNode;
}) {
  const [press, setPress] = useState<Press | null>(null);
  const [open, setOpen] = useState(false);
  const subject = press?.subject ?? null;
  const section = press?.section ?? null;
  const closed = press?.closed ?? null;
  const offers =
    subject !== null ||
    section !== null ||
    closed !== null ||
    onFoldAll !== null;
  return (
    <Menu opened={open && offers} onChange={setOpen} {...NODE_MENU}>
      <Menu.ContextMenu>
        <Lanes
          onPress={(event) => setPress(pressOn(event))}
          onPick={onPick}
          hasMenu={(event) =>
            event.target instanceof Element &&
            event.target.closest('[data-line]') !== null &&
            pressOn(event).subject !== null
          }
        >
          {children}
        </Lanes>
      </Menu.ContextMenu>
      {offers && (
        <Menu.Dropdown>
          {subject !== null && (
            <>
              <Menu.Label>{subject.name}</Menu.Label>
              <Menu.Item
                leftSection={
                  <IconListDetails size={14} stroke={1.8} aria-hidden />
                }
                onClick={() => onRead(subject.id)}
              >
                Show details
              </Menu.Item>
              <Menu.Item
                leftSection={
                  <IconFocusCentered size={14} stroke={1.8} aria-hidden />
                }
                onClick={() => onShow(subject.id)}
              >
                Show on the exploration
              </Menu.Item>
              {(section !== null || closed !== null || onFoldAll !== null) && (
                <Menu.Divider />
              )}
            </>
          )}
          {closed !== null && (
            <Menu.Item
              leftSection={
                <IconArrowAutofitHeight size={14} stroke={1.8} aria-hidden />
              }
              onClick={() => onExpand(closed)}
            >
              Expand this section
            </Menu.Item>
          )}
          {section !== null && (
            <Menu.Item
              leftSection={<IconFold size={14} stroke={1.8} aria-hidden />}
              onClick={() => onFold(section)}
            >
              Fold this section
            </Menu.Item>
          )}
          {onFoldAll !== null && (
            <Menu.Item
              leftSection={<IconFoldDown size={14} stroke={1.8} aria-hidden />}
              onClick={onFoldAll}
            >
              Fold all sections
            </Menu.Item>
          )}
        </Menu.Dropdown>
      )}
    </Menu>
  );
}

function Lanes({
  onPress,
  onPick,
  hasMenu,
  children,
  onContextMenu,
}: Pick<ComponentProps<'div'>, 'onContextMenu'> & {
  onPress: (event: MouseEvent) => void;
  onPick: ((id: string) => void) | null;
  hasMenu: (event: MouseEvent) => boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="presentation"
      className={classes.lanes}
      onContextMenu={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('[data-part="details-dock"]') !== null
        )
          return;
        onPress(event);
        onContextMenu?.(event);
      }}
      onClick={(event) => {
        const box =
          event.target instanceof Element
            ? event.target.closest('.react-flow__node')
            : null;
        const id = box?.getAttribute('data-id');
        if (onPick !== null && id != null) onPick(id);
        if (hasMenu(event) && event.target instanceof Element)
          event.target.dispatchEvent(
            new globalThis.MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: event.clientX,
              clientY: event.clientY,
            }),
          );
      }}
    >
      {children}
    </div>
  );
}

function SequenceKey({ subject }: { subject: string }) {
  return (
    <Group component="ul" gap="md" ml="auto" className={classes.sequenceKey}>
      <li>
        <span className={classes.keyThrough} aria-hidden />a call to {subject}
      </li>
      <li>
        <span className={classes.keyCycle} aria-hidden />↺ a cycle, not followed
        again
      </li>
      <li>
        <span className={classes.keyFolded} aria-hidden />
        folded by default
      </li>
    </Group>
  );
}
