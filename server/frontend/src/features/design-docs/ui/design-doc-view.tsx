import { getRouteApi } from '@tanstack/react-router';
import { useCallback } from 'react';
import type { SelectSource } from '#/features/design-docs/ui/model-tree/use-model-tree.ts';
import type { DescriptionTarget } from '../design-doc-description.ts';
import { type DesignDocViewName, readingView } from '../design-docs.model.ts';
import { DesignDocDetail } from './design-doc-detail.tsx';
import type { ViewPlace } from './view-place.ts';

const route = getRouteApi('/_shell/changes/$changeId/design-docs/$docId');

export function DesignDocView() {
  const { changeId, docId } = route.useParams();
  const view = readingView(route.useSearch());
  const navigate = route.useNavigate();
  const model = usePlace('node', 'q');
  const requirements = usePlace('entry', 'entryQ');

  const onView = useCallback(
    (next: DesignDocViewName) => {
      void navigate({
        search: (prev) => ({ ...prev, view: next }),
        viewTransition: true,
      });
    },
    [navigate],
  );

  const onOpen = useCallback(
    (target: DescriptionTarget) => {
      void navigate({
        search: (prev) =>
          target.view === 'model'
            ? { ...prev, view: target.view, node: target.node }
            : { ...prev, view: target.view, entry: target.entry },
        viewTransition: true,
      });
    },
    [navigate],
  );

  return (
    <DesignDocDetail
      changeId={changeId}
      id={docId}
      view={view}
      onView={onView}
      onOpen={onOpen}
      model={model}
      requirements={requirements}
    />
  );
}

function usePlace(row: 'node' | 'entry', asked: 'q' | 'entryQ'): ViewPlace {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const onSelect = useCallback(
    (next: string, source: SelectSource) => {
      void navigate({
        search: (prev) => ({ ...prev, [row]: next === '' ? undefined : next }),
        replace: source === 'init',
      });
    },
    [navigate, row],
  );
  const onQuery = useCallback(
    (next: string) => {
      void navigate({
        search: (prev) => ({
          ...prev,
          [asked]: next === '' ? undefined : next,
        }),
        replace: true,
      });
    },
    [navigate, asked],
  );

  return {
    selected: search[row] ?? null,
    query: search[asked] ?? '',
    onSelect,
    onQuery,
  };
}
