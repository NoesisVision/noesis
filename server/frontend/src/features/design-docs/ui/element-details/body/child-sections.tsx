import type { ReactElement } from 'react';
import type { OutlineKind } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById } from '../../../change-set.ts';
import type { ElementRef } from '../element-ref.ts';
import { section } from './section.ts';
import { BehaviorsSection } from './sections/behaviors-section.tsx';
import { ElementCardsSection } from './sections/element-cards-section.tsx';

export const childSections = (
  element: ElementRef,
  kind: OutlineKind,
  path: string,
  tree: OutlineTree,
  doc: DesignDocumentInput,
): ReactElement[] => {
  if (kind === 'module')
    return [
      ...section(ElementCardsSection, 'modules', {
        element,
        title: 'Modules',
        kind: 'module',
        nodes: tree.childrenOf(path).filter((child) => child.kind === 'module'),
        doc,
      }),
      ...section(ElementCardsSection, 'building-blocks', {
        element,
        kind: 'building_block',
        nodes: tree
          .childrenOf(path)
          .filter((child) => child.kind === 'building_block'),
        doc,
      }),
    ];
  if (kind === 'building_block')
    return section(BehaviorsSection, 'behaviors', {
      element,
      behaviors: tree
        .childrenOf(path)
        .filter((child) => child.kind === 'behavior')
        .map((node) => ({
          node,
          behavior:
            node.elementId === null
              ? null
              : findById(doc.behaviors, node.elementId),
        })),
    });
  return [];
};
