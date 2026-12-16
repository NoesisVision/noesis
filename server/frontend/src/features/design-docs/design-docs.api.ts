import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, api } from '#/shared/api/client.ts';
import type { DesignDocViolation } from '#backend/app/design-docs/design-doc.ts';
import { applyEdit, type DesignDocEdit } from './design-doc-edit.ts';
import { outlineOf } from './design-doc-outline.ts';

export const designDocsList = (change: string | null) =>
  queryOptions({
    queryKey: ['changes', change, 'design-docs'] as const,
    queryFn: async ({ signal }) => {
      if (!change) {
        return null;
      }
      const data = await api.changes[':change']['design-docs'].$get(
        { param: { change } },
        { init: { signal } },
      );
      return data.designDocs;
    },
  });

export const designDocById = (change: string, id: string) =>
  queryOptions({
    queryKey: ['changes', change, 'design-docs', id] as const,
    queryFn: async ({ signal }) => {
      const detail = await api.changes[':change']['design-docs'][':id'].$get(
        { param: { change, id } },
        { init: { signal } },
      );
      return { ...detail, outline: outlineOf(detail.document) };
    },
    retry: false,
  });

export const designDocOverlay = (
  change: string,
  id: string,
  scan: string | null,
) =>
  queryOptions({
    queryKey: ['changes', change, 'design-docs', id, 'overlay', scan] as const,
    queryFn: async ({ signal }) => {
      const data = await api.changes[':change']['design-docs'][
        ':id'
      ].overlay.$get({ param: { change, id } }, { init: { signal } });
      return data.overlay;
    },
  });

export const designDocDependencies = (
  change: string,
  id: string,
  scan: string | null,
) =>
  queryOptions({
    queryKey: [
      'changes',
      change,
      'design-docs',
      id,
      'dependencies',
      scan,
    ] as const,
    queryFn: async ({ signal }) => {
      const data = await api.changes[':change']['design-docs'][
        ':id'
      ].dependencies.$get({ param: { change, id } }, { init: { signal } });
      return data.dependencies;
    },
  });

export type DesignDocDetail = Awaited<
  ReturnType<NonNullable<ReturnType<typeof designDocById>['queryFn']>>
>;

export function useDesignDocEdit(change: string, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (edit: DesignDocEdit) => {
      const { document } = await queryClient.fetchQuery({
        ...designDocById(change, id),
        staleTime: 0,
      });
      const {
        id: _id,
        implementedAt: _implementedAt,
        ...content
      } = applyEdit(document, edit);
      return api.changes[':change']['design-docs'][':id'].$put({
        param: { change, id },
        json: content,
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['changes', change, 'design-docs'],
      }),
  });
}

export function violationsIn(error: unknown): DesignDocViolation[] | null {
  if (!(error instanceof ApiError)) return null;
  const body = error.body as { error?: unknown; violations?: unknown } | null;
  return body?.error === 'invalid_design_doc' && Array.isArray(body.violations)
    ? (body.violations as DesignDocViolation[])
    : null;
}
