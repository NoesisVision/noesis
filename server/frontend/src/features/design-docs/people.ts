import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { behaviorLabelOf } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { changed } from './change-set.ts';

interface Invocation {
  behavior: string;
  change: OutlineChange;
}

export type InvocationKind =
  | 'actor_invokes_behavior'
  | 'manual_process_invokes_behavior';

export function invokedBy(
  doc: DesignDocumentInput,
  kind: InvocationKind,
  invokerId: string,
): Invocation[] {
  const invocations: Invocation[] = [];
  for (const [relation, change] of changed(doc.relations))
    if (relation.kind === kind && relation.from === invokerId)
      invocations.push({ behavior: relation.to, change });
  return invocations.sort((a, b) =>
    behaviorLabelOf(a.behavior).localeCompare(behaviorLabelOf(b.behavior)),
  );
}

export const isInvocation = (relation: { kind: string }): boolean =>
  relation.kind === 'actor_invokes_behavior' ||
  relation.kind === 'manual_process_invokes_behavior';
