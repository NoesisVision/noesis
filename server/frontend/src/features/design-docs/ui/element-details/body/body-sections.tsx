import type { ReactElement } from 'react';
import type { OutlineNode } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById } from '../../../change-set.ts';
import type { ElementRef } from '../element-ref.ts';
import { behaviorSections } from './behavior-sections.tsx';
import { buildingBlockSections } from './building-block-sections.tsx';
import { childSections } from './child-sections.tsx';
import { moduleSections } from './module-sections.tsx';
import { partSections } from './part-sections.tsx';
import { manualProcessSections } from './people-sections.tsx';
import { section } from './section.ts';
import { NoteSection } from './sections/note-section.tsx';

export const bodySections = (
  node: OutlineNode,
  doc: DesignDocumentInput,
  tree: OutlineTree,
): ReactElement[] => {
  if (node.change === 'removed') {
    return [
      ...section(NoteSection, 'removed', {
        children: 'This design removes it.',
      }),
      ...sectionsUnder(node, tree, doc),
    ];
  }
  if (node.elementId === null) return partSections(node, doc);
  const module = findById(doc.modules, node.elementId);
  if (module) return moduleSections(module, tree, doc);
  const block = findById(doc.buildingBlocks, node.elementId);
  if (block) return buildingBlockSections(block, tree, doc);
  const behavior = findById(doc.behaviors, node.elementId);
  if (behavior) return behaviorSections(behavior, doc);
  const process = findById(doc.manualProcesses, node.elementId);
  if (process) return manualProcessSections(process, doc);
  if (findById(doc.actors, node.elementId)) return [];
  return [
    ...section(NoteSection, 'unchanged', {
      children:
        'This design does not change it; it is here because the elements under it are.',
    }),
    ...sectionsUnder(node, tree, doc),
  ];
};

const sectionsUnder = (
  node: OutlineNode,
  tree: OutlineTree,
  doc: DesignDocumentInput,
): ReactElement[] => {
  if (
    node.elementId === null ||
    node.kind === 'actor' ||
    node.kind === 'manual_process'
  )
    return [];
  const element: ElementRef = {
    collection:
      node.kind === 'module'
        ? 'modules'
        : node.kind === 'behavior'
          ? 'behaviors'
          : 'buildingBlocks',
    id: node.elementId,
  };
  return childSections(element, node.kind, node.path, tree, doc);
};
