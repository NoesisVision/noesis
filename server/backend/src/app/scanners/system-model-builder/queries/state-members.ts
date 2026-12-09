import type { TypeNode } from '../../code-parsers/code-model';
import type { CodeIndex, ExposedState } from '../code/code-index';
import { byLocationThenName } from '../shared/source-location';

export function stateMembersOf(
  type: TypeNode,
  code: CodeIndex,
): ExposedState[] {
  const byName = new Map<string, ExposedState>();
  for (const member of code.exposedStateOf(type)) {
    const { name } = member.declaredBy;
    if (!isCandidate(member) || byName.has(name)) continue;
    byName.set(name, member);
  }
  return [...byName.values()].sort((a, b) =>
    byLocationThenName(a.declaredBy, b.declaredBy),
  );
}

function isCandidate({ declaredBy }: ExposedState): boolean {
  if (
    declaredBy.origin === 'generated' ||
    declaredBy.modifiers.includes('static')
  ) {
    return false;
  }
  if (declaredBy.kind === 'property') {
    const isEvent = declaredBy.accessors.some(
      (a) => a === 'add' || a === 'remove',
    );
    return !isEvent && declaredBy.parameters.length === 0;
  }
  return declaredBy.fieldKind === 'field' && declaredBy.constantValue === null;
}
