import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '#/shared/api/client.ts';
import { createStore, useStoreValue } from '#/shared/store.ts';
import type { Views } from '#backend/app/views/views.ts';
import { NO_VIEWS } from './views.model.ts';

export type ViewsShelf = 'system-model' | { changeId: string; docId: string };

const keyOf = (shelf: ViewsShelf) =>
  shelf === 'system-model'
    ? (['views'] as const)
    : (['views', shelf.changeId, shelf.docId] as const);

const shelfApi = (shelf: ViewsShelf) => {
  if (shelf === 'system-model')
    return {
      get: (init: RequestInit) => api.views.$get({}, { init }),
      put: (views: Views) => api.views.$put({ json: views }),
    };
  const at = api.views['design-docs'][':changeId'][':docId'];
  const param = { changeId: shelf.changeId, docId: shelf.docId };
  return {
    get: (init: RequestInit) => at.$get({ param }, { init }),
    put: (views: Views) => at.$put({ param, json: views }),
  };
};

export function createSaver<T>(
  send: (value: T) => Promise<unknown>,
  onSettled: (failed: boolean) => void,
) {
  let next: { value: T } | null = null;
  let sending: Promise<void> | null = null;
  const run = async () => {
    while (next !== null) {
      const { value } = next;
      next = null;
      try {
        await send(value);
        onSettled(false);
      } catch {
        onSettled(true);
      }
    }
    sending = null;
  };
  return {
    save: (value: T) => {
      next = { value };
      sending ??= run();
    },
    settled: async () => {
      await sending;
    },
  };
}

interface Kept {
  key: readonly string[];
  unsaved: ReturnType<typeof createStore<boolean>>;
  saver: ReturnType<typeof createSaver<Views>>;
  options: ReturnType<typeof keptViewsOptions>;
}

const keptViewsOptions = (
  key: readonly string[],
  shelf: ViewsShelf,
  saver: ReturnType<typeof createSaver<Views>>,
) =>
  queryOptions({
    queryKey: key,
    queryFn: async ({ signal }) => {
      await saver.settled();
      return (await shelfApi(shelf).get({ signal })).views;
    },
  });

const shelves = new Map<string, Kept>();

function keptOf(shelf: ViewsShelf): Kept {
  const key = keyOf(shelf);
  const at = key.join('/');
  const found = shelves.get(at);
  if (found !== undefined) return found;
  const unsaved = createStore(false);
  const saver = createSaver(
    (views: Views) => shelfApi(shelf).put(views),
    (failed) => unsaved.set(failed),
  );
  const kept = {
    key,
    unsaved,
    saver,
    options: keptViewsOptions(key, shelf, saver),
  };
  shelves.set(at, kept);
  return kept;
}

export function useViews(shelf: ViewsShelf = 'system-model') {
  const queryClient = useQueryClient();
  const { key, unsaved, saver, options } = keptOf(shelf);
  const query = useQuery(options);
  const isUnsaved = useStoreValue(unsaved, (failed) => failed);
  const change = useCallback(
    (next: (now: Views) => Views) => {
      const kept = queryClient.getQueryData<Views>(key);
      const before = kept ?? NO_VIEWS;
      const views = next(before);
      if (views === before) return;
      void queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData(key, views);
      if (kept !== undefined) saver.save(views);
    },
    [queryClient, key, saver],
  );
  const read = useCallback(
    () => queryClient.getQueryData<Views>(key) ?? NO_VIEWS,
    [queryClient, key],
  );
  return {
    shelf,
    read,
    views: query.data ?? NO_VIEWS,
    isPending: query.isPending,
    failure: query.error,
    isUnsaved,
    change,
  };
}

export type KeptViews = ReturnType<typeof useViews>;
