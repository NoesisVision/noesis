import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { byIdOf } from '#/shared/collections.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { useStoreValue } from '#/shared/store.ts';
import type { Dependency } from '#backend/app/system-model/dependencies.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import type { ViewAct } from '#backend/app/views/view-desk.ts';
import type { ElementChoice } from '../../exploration-choice.ts';
import {
  choiceOf,
  type Exploration,
  explorationOf,
  type Slice,
  slicesOf,
} from '../../system-model-exploration.ts';
import { updateChat, viewAgentChat } from '../../view-agent-chat.ts';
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
import { AGENT_FIELD, AgentPanel } from './agent-panel.tsx';
import { SlicesBox } from './slices-box.tsx';
import { type Performed, useViewAgent } from './use-view-agent.ts';
import {
  type Places,
  placesOfNodes,
  samePlaces,
  seedFromPlaces,
} from './view-places.ts';
import classes from './views-exploration.module.css';

const NOTICE_MS = 8000;
const AGENT_SLIDES_MS = 250;
const AGENT_COVERS_BELOW = 1100;

interface Notice {
  says: string;
  undo: () => void;
}

export function ViewsExploration({
  model,
  dependencies,
  slice,
  onSlice,
  kept: { views, read, change, failure, isUnsaved },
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

  const perform = (act: ViewAct): Performed => {
    const now = read();
    const ofAct = slicesOf(model, now).find(({ id }) => id === act.view);
    switch (act.do) {
      case 'create': {
        const { view: id, elements, named } = act;
        const name = freeName(act.name, slicesOf(model, now));
        const view = { ...newView(name, 'agent', elements), id };
        change((all) => withView(all, view));
        open(id);
        return {
          card: {
            view: id,
            name,
            does: 'created',
            elements: elements.length,
            named,
          },
          undo: () => {
            change((all) => withoutView(all, id));
            open(slice);
          },
        };
      }
      case 'open':
        open(act.view);
        return { card: null, undo: null };
      case 'rename': {
        onRename(act.view, act.name);
        return {
          card: null,
          undo:
            ofAct === undefined ? null : () => onRename(act.view, ofAct.name),
        };
      }
      case 'delete':
        return { card: null, undo: remove(act.view)?.undo ?? null };
      case 'add':
      case 'remove': {
        const isAdding = act.do === 'add';
        const held = new Set(ofAct?.holds);
        const ids = act.elements.filter((id) => held.has(id) !== isAdding);
        const run = (shows: boolean) => {
          open(act.view);
          setCommands((all) => [
            ...all,
            { slice: act.view, ids, shown: shows },
          ]);
        };
        run(isAdding);
        return {
          card: {
            view: act.view,
            name: ofAct?.name ?? '',
            does: isAdding ? 'added' : 'removed',
            elements: ids.length,
            named: act.named,
          },
          undo: () => run(!isAdding),
        };
      }
    }
  };
  const chat = useStoreValue(viewAgentChat, (all) => all);
  const agent = useViewAgent(() => {
    const now = read();
    return {
      slices: slicesOf(model, now).map(({ id, kind, name, holds }) => ({
        id,
        kind,
        name,
        holds: [...holds],
      })),
      open: slice === null ? [] : [slice],
    };
  }, perform);
  const askAgent = useCallback(() => {
    updateChat({ open: true });
    setTimeout(
      () => document.getElementById(AGENT_FIELD)?.focus(),
      AGENT_SLIDES_MS,
    );
  }, []);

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
      <AgentPanel
        isOpen={chat.open}
        messages={chat.messages}
        working={agent.working}
        about={shown?.name ?? 'Main'}
        draft={chat.draft}
        onDraft={(draft) => updateChat({ draft })}
        onSend={(text) => void agent.send(text)}
        onStop={agent.stop}
        onUndo={agent.undo}
        onConfirmMany={(elements) =>
          void agent.send(`Yes, add all ${elements} elements.`, true)
        }
        onOpenView={(id) => {
          open(id);
          if (window.innerWidth < AGENT_COVERS_BELOW)
            updateChat({ open: false });
        }}
        exists={(id) => slices.some((each) => each.id === id)}
        onClose={() => updateChat({ open: false })}
      />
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
  const onDrawn = useCallback(
    (drawn: readonly string[]) =>
      change((now) =>
        holdsExactly(now, id, drawn)
          ? now
          : withChangedView(now, id, { holds: [...drawn] }),
      ),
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
