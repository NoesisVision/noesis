import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '#/shared/api/client.ts';

const NEWEST_KEY = ['system-models', 'newest'] as const;

/** The model scanned last; `null` before the first scan. */
export const newestSystemModel = queryOptions({
  queryKey: NEWEST_KEY,
  queryFn: async ({ signal }) => {
    const data = await api['system-models'].newest.$get(
      {},
      { init: { signal } },
    );
    return data.systemModel;
  },
});

/**
 * What depends on what in the model scanned last, as the backend works it
 * out; `null` before the first scan. Keyed by the scan it is read for, so a
 * new scan is never drawn with the last one's.
 */
export const newestDependencies = (scan: string) =>
  queryOptions({
    queryKey: [...NEWEST_KEY, 'dependencies', scan] as const,
    queryFn: async ({ signal }) => {
      const data = await api['system-models'].newest.dependencies.$get(
        {},
        { init: { signal } },
      );
      return data.dependencies;
    },
  });

/** Scans the code with the server's scanner; the model found becomes the newest. */
export function useScanSystemModel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api['system-models'].$post()).systemModel,
    onSuccess: (systemModel) =>
      queryClient.setQueryData(NEWEST_KEY, systemModel),
  });
}
