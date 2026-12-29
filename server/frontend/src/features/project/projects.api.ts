import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
} from '@tanstack/react-query';
import { api } from '#/shared/api/client.ts';

const PROJECTS_KEY = ['projects'] as const;

export const listedProjects = queryOptions({
  queryKey: PROJECTS_KEY,
  queryFn: async ({ signal }) => {
    const data = await api.projects.$get({}, { init: { signal } });
    return data.projects;
  },
  throwOnError: false,
});

export function useCheckedProject(path: string) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, 'check', path] as const,
    queryFn: async ({ signal }) => {
      const data = await api.projects.check.$post(
        { json: { path } },
        { init: { signal } },
      );
      return data.checked;
    },
    enabled: path !== '',
    placeholderData: keepPreviousData,
    throwOnError: false,
  });
}

export function useFolderListing(path: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...PROJECTS_KEY, 'folders', path] as const,
    queryFn: async ({ signal }) => {
      const data = await api.projects.folders.$post(
        { json: path === null ? {} : { path } },
        { init: { signal } },
      );
      return data.listing;
    },
    enabled,
    placeholderData: keepPreviousData,
    throwOnError: false,
  });
}

export function useOpenProject() {
  return useMutation({
    mutationFn: async (path: string) => {
      const data = await api.projects.open.$post({ json: { path } });
      return data.opened;
    },
  });
}
