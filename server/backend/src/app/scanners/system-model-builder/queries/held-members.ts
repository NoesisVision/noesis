import type {
  FieldNode,
  MethodNode,
  PropertyNode,
  TypeNode,
  TypeRef,
} from '../../code-parsers/code-model';
import type { CodeIndex, Holding } from '../code/code-index';
import { byLocationThenName } from '../shared/source-location';
import { holdsValue } from './value-member';

export interface HeldMember {
  readonly name: string;
  readonly type: TypeRef;
  readonly declaredBy: PropertyNode | FieldNode | MethodNode;
}

/** What the type holds, one member per name: the first in the code. */
export function heldMembersOf(type: TypeNode, code: CodeIndex): HeldMember[] {
  const byName = new Map<string, HeldMember>();
  const held = code
    .holdingsOf(type)
    .filter((holding) => isCandidate(holding) && !isExcluded(holding, code))
    .map(memberOf)
    .sort((a, b) => byLocationThenName(a.declaredBy, b.declaredBy));
  for (const member of held) {
    if (!byName.has(member.name)) byName.set(member.name, member);
  }
  return [...byName.values()];
}

function isCandidate({ declaredBy }: Holding): boolean {
  return declaredBy.kind === 'method'
    ? declaredBy.origin !== 'generated'
    : holdsValue(declaredBy);
}

function isExcluded(holding: Holding, code: CodeIndex): boolean {
  if (code.isExcluded(holding.declaredBy)) return true;
  return (
    holding.parameter !== null &&
    code.isParameterExcluded(holding.declaredBy, holding.parameter.name)
  );
}

function memberOf({ declaredBy, parameter }: Holding): HeldMember {
  return parameter === null
    ? { name: declaredBy.name, type: declaredBy.type, declaredBy }
    : { name: parameter.name, type: parameter.type, declaredBy };
}
