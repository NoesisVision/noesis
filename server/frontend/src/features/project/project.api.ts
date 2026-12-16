import { queryOptions } from '@tanstack/react-query';
import { api } from '#/shared/api/client.ts';

export const currentProject = queryOptions({
  queryKey: ['project'] as const,
  queryFn: async ({ signal }) => {
    const data = await api.project.$get({}, { init: { signal } });
    return data.project;
  },
  staleTime: Number.POSITIVE_INFINITY,
});
