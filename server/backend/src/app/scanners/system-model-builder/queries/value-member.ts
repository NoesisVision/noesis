import type { FieldNode, PropertyNode } from '../../code-parsers/code-model';

export function holdsValue(member: PropertyNode | FieldNode): boolean {
  if (member.origin === 'generated') return false;
  if (member.kind === 'property') {
    const isEvent = member.accessors.some((a) => a === 'add' || a === 'remove');
    return !isEvent && member.parameters.length === 0;
  }
  return member.fieldKind === 'field' && member.constantValue === null;
}
