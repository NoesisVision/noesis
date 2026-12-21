import {
  IconAffiliate,
  IconBinaryTree2,
  IconInfoCircle,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';
import {
  ModelReader,
  type SelectSource,
} from '#/features/design-docs/model-reader.ts';
import { currentProject } from '#/features/project/project.api.ts';
import { describeFailure } from '#/shared/api/failure.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { FormattedDate } from '#/shared/ui/formatted-date.tsx';
import { LoadingPanel } from '#/shared/ui/loading-panel.tsx';
import { PageHeading } from '#/shared/ui/page-heading.tsx';
import { StatusPanel } from '#/shared/ui/status-panel.tsx';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import {
  newestDependencies,
  newestSystemModel,
  useScanSystemModel,
} from '../system-model.api.ts';
import {
  designOf,
  isSystemModelView,
  SYSTEM_MODEL_VIEW_LABELS,
  SYSTEM_MODEL_VIEWS,
  type SystemModelViewName,
} from '../system-model.model.ts';
import { useViews } from '../views.api.ts';
import { SetUpScanning } from './set-up-scanning.tsx';
import { AgentToggle } from './views/agent-toggle.tsx';
import { ViewsExploration } from './views/views-exploration.tsx';
import classes from './system-model-view.module.css';

const route = getRouteApi('/_shell/system-model');

export function SystemModelView() {
  const query = useQuery(newestSystemModel);
  const scan = useScanSystemModel();
  const { view, onView } = useView();
  const { data: project } = useQuery(currentProject);
  const notSetUp = project !== undefined && project.scanning !== 'ready';
  const scanButton = notSetUp ? (
    <SetUpScanning found={project.stack} />
  ) : (
    <Button loading={scan.isPending} onClick={() => scan.mutate()}>
      Scan
    </Button>
  );
  const model = query.data ?? null;
  const failure = scan.isError ? describeFailure(scan.error) : null;
  return (
    <div className={classes.surface}>
      <Group justify="space-between" gap="md" className={classes.header}>
        <PageHeading title="System model" tone="brand" />
        <Group gap="sm" wrap="nowrap" className={classes.controls}>
          {model !== null && (
            <>
              <ScanDetails model={model} />
              <SegmentedControl
                aria-label="Read the system model as"
                value={view}
                data={VIEWS}
                onChange={(value) => {
                  if (isSystemModelView(value)) onView(value);
                }}
              />
            </>
          )}
          {model !== null && view === 'exploration' && <AgentToggle />}
          {!query.isPending && scanButton}
        </Group>
      </Group>
      {failure !== null && (
        <Alert
          color="red"
          title={failure.title}
          withCloseButton
          closeButtonLabel="Dismiss"
          onClose={() => scan.reset()}
        >
          {failure.description}
        </Alert>
      )}
      {query.isPending ? (
        <LoadingPanel label="Loading the system model…" />
      ) : model !== null ? (
        <ScannedModel key={model.id} model={model} view={view} />
      ) : (
        <StatusPanel
          headingLevel={2}
          title="No system model is scanned yet"
          description={
            notSetUp
              ? 'Scanning is not set up for this project yet. Pick what its code is written in, and the agent sets up the scanner, then scans.'
              : "Scan the repository's code to read its modules, building blocks and behaviors."
          }
          action={scanButton}
        />
      )}
    </div>
  );
}

function ScanDetails({ model }: { model: SystemModel }) {
  const details = (
    <>
      {'Scanned '}
      <FormattedDate value={model.scanned_at} />
    </>
  );
  return (
    <Tooltip label={details} position="bottom">
      <ActionIcon variant="subtle" color="gray" size={34}>
        <IconInfoCircle size={18} stroke={1.7} aria-hidden />
        <VisuallyHidden>{details}</VisuallyHidden>
      </ActionIcon>
    </Tooltip>
  );
}

function ScannedModel({
  model,
  view,
}: {
  model: SystemModel;
  view: SystemModelViewName;
}) {
  const document = useMemo(() => designOf(model), [model]);
  const place = usePlace();
  const { slice, onSlice } = useSlice();
  return view === 'exploration' ? (
    <ScannedExploration
      key={model.id}
      model={model}
      slice={slice}
      onSlice={onSlice}
    />
  ) : (
    <ModelReader document={document} {...place} />
  );
}

function ScannedExploration({
  model,
  slice,
  onSlice,
}: {
  model: SystemModel;
  slice: string | null;
  onSlice: (slice: string | null) => void;
}) {
  const dependencies = useQuery(newestDependencies(model.id));
  const kept = useViews();
  if (dependencies.data === undefined || kept.isPending)
    return <LoadingPanel label="Loading the dependencies…" />;
  return (
    <ViewsExploration
      model={model}
      dependencies={dependencies.data ?? undefined}
      slice={slice}
      onSlice={onSlice}
      kept={kept}
    />
  );
}

const VIEW_ICONS = {
  model: IconBinaryTree2,
  exploration: IconAffiliate,
} as const satisfies Record<SystemModelViewName, unknown>;

const VIEWS = SYSTEM_MODEL_VIEWS.map((value) => {
  const Icon = VIEW_ICONS[value];
  return {
    value,
    label: (
      <Group gap={6} wrap="nowrap">
        <Icon size={16} stroke={1.6} aria-hidden />
        {SYSTEM_MODEL_VIEW_LABELS[value]}
      </Group>
    ),
  };
});

function useView() {
  const { view } = route.useSearch();
  const navigate = route.useNavigate();
  const onView = useCallback(
    (next: SystemModelViewName) => {
      void navigate({
        search: (prev) => ({
          ...prev,
          view: next === 'exploration' ? next : undefined,
        }),
      });
    },
    [navigate],
  );
  return { view: view ?? ('model' as const), onView };
}

function useSlice() {
  const { slice } = route.useSearch();
  const navigate = route.useNavigate();
  const onSlice = useCallback(
    (next: string | null) => {
      void navigate({
        search: (prev) => ({ ...prev, slice: next ?? undefined }),
      });
    },
    [navigate],
  );
  return { slice: slice ?? null, onSlice };
}

function usePlace() {
  const { node, q } = route.useSearch();
  const navigate = route.useNavigate();
  const onSelect = useCallback(
    (next: string, source: SelectSource) => {
      void navigate({
        search: (prev) => ({ ...prev, node: next === '' ? undefined : next }),
        replace: source === 'init',
      });
    },
    [navigate],
  );
  const onQuery = useCallback(
    (next: string) => {
      void navigate({
        search: (prev) => ({ ...prev, q: next === '' ? undefined : next }),
        replace: true,
      });
    },
    [navigate],
  );
  return { selected: node ?? null, query: q ?? '', onSelect, onQuery };
}
