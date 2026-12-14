import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { behaviorLabelOf } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { changed } from './change-set.ts';

/*
 * Who drives the system, as a design reads it. An actor invokes behaviors,
 * and so does a manual process, in no order; nothing on a behavior says who
 * calls it. Actors and manual processes stand at the top of the tree, each
 * on its own.
 */

/** One behavior an actor or a manual process invokes, with what the design does to the relation. */
interface Invocation {
  behavior: string;
  change: OutlineChange;
}

/** The relations by which an actor or a manual process invokes a behavior. */
export type InvocationKind =
  | 'actor_invokes_behavior'
  | 'manual_process_invokes_behavior';

/** The behaviors an actor or a manual process invokes, by block and name; one the design removes too. */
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

/** Whether a relation is one by which an actor or a manual process invokes a behavior. */
export const isInvocation = (relation: { kind: string }): boolean =>
  relation.kind === 'actor_invokes_behavior' ||
  relation.kind === 'manual_process_invokes_behavior';
