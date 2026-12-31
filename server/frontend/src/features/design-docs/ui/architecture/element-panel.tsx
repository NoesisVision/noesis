import { useMemo } from 'react';
import { outlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { outlineOf } from '../../design-doc-outline.ts';
import { DetailsPanel } from './details-panel.tsx';
import { ElementBody } from './element-body.tsx';

export const useModelTree = (document: DesignDocumentInput, marked: boolean) =>
  useMemo(
    () =>
      outlineTree(
        marked
          ? outlineOf(document)
          : outlineOf(document).map((node) => ({
              ...node,
              change: 'unchanged' as const,
            })),
      ),
    [document, marked],
  );

export function ElementPanel({
  id,
  document,
  eyebrow,
  title,
  onSelectElement,
  onMinimize,
  marked = false,
}: {
  id: string;
  document: DesignDocumentInput;
  marked?: boolean;
  eyebrow: string;
  title: string;
  onSelectElement: (id: string) => void;
  onMinimize?: () => void;
}) {
  const modelTree = useModelTree(document, marked);
  return (
    <DetailsPanel
      document={document}
      modelTree={modelTree}
      onSelectElement={onSelectElement}
      onMinimize={onMinimize}
      glance
      eyebrow={eyebrow}
      title={title}
      change={modelTree.byPath.get(id)?.change}
    >
      <ElementBody
        id={id}
        document={document}
        modelTree={modelTree}
        amongModel
      />
    </DetailsPanel>
  );
}
