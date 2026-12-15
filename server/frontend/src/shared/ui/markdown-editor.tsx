import { lazy, type ReactNode, Suspense } from 'react';
import { LoadingPanel } from '#/shared/ui/loading-panel.tsx';
import type { MarkdownEditorProps } from './markdown-editor-surface.tsx';

const Surface = lazy(() => import('./markdown-editor-surface.tsx'));

export function MarkdownEditor({
  fallback,
  ...props
}: MarkdownEditorProps & { fallback?: ReactNode }) {
  return (
    <Suspense
      fallback={
        fallback === undefined ? (
          <LoadingPanel label="Opening the editor…" />
        ) : (
          fallback
        )
      }
    >
      <Surface {...props} />
    </Suspense>
  );
}
