import { createFileRoute } from '@tanstack/react-router';
import { DesignBufferView } from '#/features/design-buffer/ui/design-buffer-view.tsx';
import { withViewHeader } from '#/shell/with-view-header.tsx';

export const Route = createFileRoute('/_shell/design-buffer')({
  component: withViewHeader(DesignBufferView),
});
