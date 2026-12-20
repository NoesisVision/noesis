import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { callKeyOf } from '../../call-sequence.ts';
import type { Pair } from '../../exploration-relations.ts';
import type { CallChange } from './call-sequence-modal.tsx';

const CALL_KINDS: ReadonlySet<string> = new Set([
  'behavior_invokes_behavior',
  'manual_process_invokes_behavior',
]);

interface CallLike {
  kind: string;
  from: string;
  to?: unknown;
}

export interface DesignedCalls {
  changes: ReadonlyMap<string, CallChange>;
  removed: readonly Pair[];
}

export function designedCallsOf(document: DesignDocumentInput): DesignedCalls {
  const changes = new Map<string, CallChange>();
  const removed: Pair[] = [];
  const relations = document.relations;
  for (const change of ['added', 'modified', 'removed'] as const)
    for (const relation of (relations?.[change] ?? []) as CallLike[]) {
      if (!CALL_KINDS.has(relation.kind) || typeof relation.to !== 'string')
        continue;
      changes.set(callKeyOf(relation.from, relation.to), change);
      if (change === 'removed') removed.push([relation.from, relation.to]);
    }
  return { changes, removed };
}
