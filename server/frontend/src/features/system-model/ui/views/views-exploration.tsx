import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAgentPanel } from '#/features/agent/agent-panel-context.tsx';
import { byIdOf } from '#/shared/collections.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import type { Dependency } from '#backend/app/system-model/dependencies.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import type { Views } from '#backend/app/views/views.ts';
import { agentViewsChange, hasDrawn, sameViews } from '../../agent-views.ts';
import type { ElementChoice } from '../../exploration-choice.ts';
import { explorationPlace } from '../../exploration-place.ts';
import {
  choiceOf,
  type Exploration,
  explorationOf,
  type Slice,
  slicesOf,
} from '../../system-model-exploration.ts';
import type { KeptViews } from '../../views.api.ts';
import {
  freeName,
  holdsExactly,
  newView,
  renamed,
  withChangedView,
  withoutView,
  withView,
  withViewBack,
} from '../../views.model.ts';
import type { ExplorationNode } from '../exploration/exploration-node.ts';
import { sliceDiagramId } from '../exploration/exploration-steps.ts';
import {
  type ExplorationCommand,
  ExplorationView,
  type ExplorationViewProps,
} from '../exploration/exploration-view.tsx';
import { SlicesBox } from './slices-box.tsx';
import {
  type Places,
  placesOfNodes,
  samePlaces,
  seedFromPlaces,
} from './view-places.ts';
import classes from './views-exploration.module.css';

const NOTICE_MS = 8000;

interface Notice {
  says: string;
  undo: () => void;
}

export function ViewsExploration({
  model,
  dependencies,
  slice,
  onSlice,
  kept: { shelf, views, read, change: changeKept, failure, isUnsaved },
  diagramId = model.id,
  design,
  opensOn,
}: {
  model: SystemModel;
  dependencies: readonly Dependency[] | undefined;
  slice: string | null;
  onSlice: (slice: string | null) => void;
  kept: KeptViews;
  diagramId?: string;
  design?: ExplorationViewProps['design'];
  opensOn?: ElementChoice;
}) {
  const exploration = useMemo(
    () => explorationOf(model, dependencies),
    [model, dependencies],
  );
  const slices = useMemo(
    () => slicesOf(model, { views: views.views, names: views.names }),
    [model, views.views, views.names],
  );
  const shown = slices.find(({ id }) => id === slice) ?? null;
  const known = useRef<Views>(views);
  const change = useCallback(
    (next: (now: Views) => Views) =>
      changeKept((now) => {
        const views = next(now);
        known.current = views;
        return views;
      }),
    [changeKept],
  );

  const [isWide] = useState(
    () => window.matchMedia('(min-width: 760px)').matches,
  );
  const [switched, setSwitched] = useState<'keys' | 'pointer' | null>(null);
  const [expanded, setExpanded] = useState(isWide);
  const [editing, setEditing] = useState<string | null>(null);
  const [commands, setCommands] = useState<readonly ExplorationCommand[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const open = useCallback(
    (id: string | null, byKeys = false) => {
      setSwitched(byKeys ? 'keys' : 'pointer');
      onSlice(id);
    },
    [onSlice],
  );

  const make = useCallback(() => {
    const view = newView(freeName('New view', slices), 'user');
    change((now) => withView(now, view));
    setExpanded(true);
    setEditing(view.id);
    open(view.id);
  }, [change, slices, open]);
  const remove = useCallback(
    (id: string) => {
      const was = read();
      const at = was.views.findIndex((view) => view.id === id);
      const view = was.views[at];
      if (view === undefined) return null;
      change((now) => withoutView(now, id));
      const wasOpen = slice === id;
      if (wasOpen) open((was.views[at - 1] ?? was.views[at + 1])?.id ?? null);
      return {
        name: view.name,
        undo: () => {
          change((now) => withViewBack(now, was, id));
          if (wasOpen) open(id);
        },
      };
    },
    [read, change, slice, open],
  );
  const onDelete = useCallback(
    (id: string) => {
      const removed = remove(id);
      if (removed !== null)
        setNotice({ says: `Deleted ${removed.name}`, undo: removed.undo });
    },
    [remove],
  );
  const onRename = useCallback(
    (id: string, name: string) => {
      const named = slicesOf(model, read()).find((each) => each.id === id);
      if (named !== undefined) change((now) => renamed(now, named, name));
    },
    [model, read, change],
  );

  const { open: askAgent } = useAgentPanel();
  const openId = shown?.id ?? null;
  const openName = shown?.name ?? '';
  useEffect(() => {
    explorationPlace.set({
      shelf,
      open: openId === null ? null : { id: openId, name: openName },
    });
  }, [shelf, openId, openName]);
  useEffect(() => () => explorationPlace.set(null), []);

  const followAgent = useEffectEvent((before: Views) => {
    const done = agentViewsChange(before, views);
    const exists = (id: string | null) =>
      id !== null && slicesOf(model, views).some((each) => each.id === id);
    if (done.drawn.length > 0)
      setCommands((all) => [
        ...all,
        ...done.drawn.map(({ view, ids, shown: shows }) => ({
          slice: view,
          ids: [...ids],
          shown: shows,
        })),
      ]);
    const made = done.created.at(-1);
    if (exists(done.open)) open(done.open);
    else if (slice !== null && done.deleted.includes(slice)) open(null);
    if (made !== undefined) {
      const name = views.views.find(({ id }) => id === made)?.name ?? '';
      setNotice({
        says: `The agent made ${name}`,
        undo: () => {
          change((now) => withoutView(now, made));
          open(slice);
        },
      });
    } else if (done.deleted.length > 0) {
      const gone = done.deleted;
      setNotice({
        says: `The agent deleted ${before.views.find(({ id }) => id === gone[0])?.name ?? 'a view'}`,
        undo: () =>
          change((now) =>
            gone.reduce((all, id) => withViewBack(all, before, id), now),
          ),
      });
    }
  });
  useEffect(() => {
    const before = known.current;
    known.current = views;
    if (!sameViews(before, views)) followAgent(before);
  }, [views]);

  const command = commands.find((each) => each.slice === shown?.id) ?? null;
  const onCommandDone = useCallback(
    () => setCommands((all) => all.filter((each) => each !== command)),
    [command],
  );
  const box = (
    <SlicesBox
      slices={slices}
      viewsOf={design === undefined ? 'system-model' : 'design-doc'}
      open={shown?.id ?? null}
      expanded={expanded}
      editing={editing}
      focusOpen={switched === 'keys'}
      onExpanded={setExpanded}
      onOpen={open}
      onNew={make}
      onEdit={setEditing}
      onRename={onRename}
      onDelete={onDelete}
    />
  );
  const beside = expanded && isWide;

  return (
    <Box className={classes.split}>
      <Box className={classes.main}>
        {shown === null ? (
          <ExplorationView
            key=""
            model={model}
            dependencies={dependencies}
            diagramId={diagramId}
            opensOn={opensOn}
            designOpening={opensOn}
            design={design}
            arriving={switched !== null}
            beside={beside}
            corner={box}
          />
        ) : (
          <SliceExploration
            key={shown.id}
            model={model}
            dependencies={dependencies}
            slice={shown}
            places={views.views.find(({ id }) => id === shown.id)?.places}
            exploration={exploration}
            diagramId={diagramId}
            design={design}
            designOpening={opensOn}
            arriving={switched !== null}
            beside={beside}
            command={command}
            onCommandDone={onCommandDone}
            change={change}
            onAskAgent={askAgent}
            corner={box}
          />
        )}
        {notice !== null ? (
          <Box component="output" className={classes.notice}>
            <Text fz="sm">{notice.says}</Text>
            <Button
              size="xs"
              variant="light"
              onClick={() => {
                notice.undo();
                setNotice(null);
              }}
            >
              Undo
            </Button>
          </Box>
        ) : (
          (failure !== null || isUnsaved) && (
            <Box className={classes.notice} role="alert">
              <Text fz="sm" pr="xs">
                {failure !== null
                  ? 'Your views could not be read. Changes made now are not saved.'
                  : 'Your views could not be saved. They are saved with your next change.'}
              </Text>
            </Box>
          )
        )}
      </Box>
    </Box>
  );
}

function SliceExploration({
  model,
  dependencies,
  slice,
  places,
  exploration,
  diagramId,
  design,
  designOpening,
  arriving,
  beside,
  command,
  onCommandDone,
  change,
  onAskAgent,
  corner,
}: {
  model: SystemModel;
  dependencies: readonly Dependency[] | undefined;
  slice: Slice;
  places: Places | undefined;
  exploration: Exploration;
  diagramId: string;
  design: ExplorationViewProps['design'];
  designOpening: ElementChoice | undefined;
  arriving: boolean;
  beside: boolean;
  command: ExplorationCommand | null;
  onCommandDone: () => void;
  change: KeptViews['change'];
  onAskAgent: () => void;
  corner: ReactNode;
}) {
  const { id, kind, name } = slice;
  const [opensOn] = useState(() => {
    if (places !== undefined)
      seedFromPlaces(
        slice,
        places,
        exploration,
        byIdOf(exploration.elements),
        diagramId,
      );
    return choiceOf(slice);
  });
  const isView = kind === 'view';
  const designAlone = useMemo(
    () =>
      designOpening === undefined ? undefined : within(designOpening, slice),
    [designOpening, slice],
  );
  const drawnOnce = useRef(false);
  const onDrawn = useCallback(
    (drawn: readonly string[]) =>
      change((now) => {
        const held = now.views.find((view) => view.id === id)?.holds ?? [];
        drawnOnce.current ||= hasDrawn(held, drawn);
        if (!drawnOnce.current || holdsExactly(now, id, drawn)) return now;
        return withChangedView(now, id, { holds: [...drawn] });
      }),
    [change, id],
  );
  const onStanding = useCallback(
    (nodes: readonly ExplorationNode[]) => {
      const seen = placesOfNodes(nodes);
      change((now) =>
        samePlaces(now.views.find((view) => view.id === id)?.places ?? {}, seen)
          ? now
          : withChangedView(now, id, { places: seen }),
      );
    },
    [change, id],
  );
  const blank = useMemo(
    () =>
      isView ? { title: `${name} is empty`, onAsk: onAskAgent } : undefined,
    [isView, name, onAskAgent],
  );
  return (
    <ExplorationView
      model={model}
      dependencies={dependencies}
      diagramId={sliceDiagramId(diagramId, id)}
      opensOn={opensOn}
      design={design}
      designOpening={designAlone}
      arriving={arriving}
      beside={beside}
      command={command}
      onCommandDone={onCommandDone}
      onDrawn={isView ? onDrawn : undefined}
      onStanding={isView ? onStanding : undefined}
      blank={blank}
      corner={corner}
    />
  );
}

function within(
  { picks }: ElementChoice,
  { holds }: Slice,
): ElementChoice | undefined {
  const held = new Set(holds);
  const added = new Set([...picks.added].filter((id) => held.has(id)));
  return added.size === 0
    ? undefined
    : { shown: new Set(), picks: { ...picks, added } };
}
