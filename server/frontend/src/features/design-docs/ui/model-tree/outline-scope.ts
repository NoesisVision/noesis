import { ownerOf } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { writtenIn } from '../../change-set.ts';
import { valueOf } from '../../design-doc-field.ts';
import type { OutlineNode } from './model-outline.ts';

export type OutlineScope = 'all' | 'public';

export function publicOutline(
  outline: readonly OutlineNode[],
  doc: DesignDocumentInput,
): OutlineNode[] {
  const driving = new Set(
    writtenIn(doc.buildingBlocks)
      .filter((block) => valueOf(block.type) === 'application_service')
      .map((block) => block.id),
  );
  const isPublic = new Set(
    writtenIn(doc.behaviors)
      .filter((behavior) => driving.has(ownerOf(behavior.id)))
      .map((behavior) => behavior.id),
  );
  const byPath = new Map(outline.map((node) => [node.path, node]));
  const kept = new Set<string>();
  for (const node of outline) {
    if (node.kind !== 'behavior' || node.elementId === null) continue;
    if (!isPublic.has(node.elementId)) continue;
    for (
      let step: OutlineNode | undefined = node;
      step !== undefined && !kept.has(step.path);
      step = step.parentPath === null ? undefined : byPath.get(step.parentPath)
    )
      kept.add(step.path);
  }
  return outline.filter((node) => kept.has(node.path));
}
