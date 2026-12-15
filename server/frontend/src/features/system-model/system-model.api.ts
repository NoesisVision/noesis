import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '#/shared/api/client.ts';

const NEWEST_KEY = ['system-models', 'newest'] as const;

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

export function useScanSystemModel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api['system-models'].$post()).systemModel,
    onSuccess: (systemModel) =>
      queryClient.setQueryData(NEWEST_KEY, systemModel),
  });
}
