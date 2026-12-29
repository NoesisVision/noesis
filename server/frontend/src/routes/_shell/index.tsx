import { createFileRoute, redirect } from '@tanstack/react-router';
import { changesList } from '#/features/changes/changes.api.ts';
import { readLastChange } from '#/features/changes/current-change.ts';
import { NoChangesView } from '#/features/changes/ui/no-changes.tsx';

export const Route = createFileRoute('/_shell/')({
  beforeLoad: async ({ context }) => {
    const changes = await context.queryClient.query(changesList);
    const last = readLastChange();
    const target = changes.find((c) => c.id === last) ?? changes[0];
    if (target) {
      throw redirect({
        to: '/changes/$changeId',
        params: { changeId: target.id },
        search: true,
        replace: true,
      });
    }
  },
  component: NoChangesView,
});
