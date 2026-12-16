import { createFileRoute } from '@tanstack/react-router';
import { changesWithEntriesList } from '#/features/changes/changes.api.ts';
import { ShellLayout } from '#/shell/shell-layout.tsx';

export const Route = createFileRoute('/_shell')({
  loader: ({ context }) => context.queryClient.query(changesWithEntriesList),
  component: ShellLayout,
});
