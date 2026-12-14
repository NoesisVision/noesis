import { type BuildingBlockId, ElementName } from '#backend/app/element-id';
import type { TypeNode } from '../../code-parsers/code-model';
import { type HeldMember, heldMembersOf } from '../queries/held-members';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

type StateRelation = RelationOf<'has_state'>;

/**
 * What every block holds, of any kind, as its state: a member whose type is
 * a data block or a primitive. A member whose type is a block that does work
 * gives no relation.
 */
export function memberRelationsOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): StateRelation[] {
  const relations: StateRelation[] = [];
  for (const { id: from, nodes } of blocks.found) {
    for (const type of nodes) {
      for (const member of heldMembersOf(type, context.code)) {
        const relation = stateOf(from, type, member, blocks, context);
        if (relation !== null) relations.push(relation);
      }
    }
  }
  return relations;
}

function stateOf(
  from: BuildingBlockId,
  holder: TypeNode,
  member: HeldMember,
  blocks: BuildingBlocks,
  context: BuildContext,
): StateRelation | null {
  const { name: codeName, type, declaredBy } = member;
  // Through the platform's collections and wrappers only: a generic type of
  // the code that names a block does not hold one. A type that is no element
  // is reported of a data block alone: most members of a block that does
  // work hold nothing the model has a word for.
  const resolved = blocks.typeResolver.resolve(
    type,
    declaredBy,
    blocks.kinds.isData(from) ? subjectOf(member) : null,
    'platformTypes',
  );
  if (resolved === null || blocks.kinds.isWorker(resolved.ref)) return null;
  const name = ElementName.safeParse(codeName);
  if (!name.success) {
    context.diagnostics.debug(
      `${declaredBy.id}: the state member name "${codeName}" is no element name; left out`,
      declaredBy,
    );
    return null;
  }
  return {
    kind: 'has_state',
    from,
    to: resolved.ref,
    name: name.data,
    cardinality: resolved.cardinality,
    sourceOfTruth:
      context.code.isSourceOfTruth(holder) &&
      context.code.isSourceOfTruth(declaredBy),
  };
}

function subjectOf({ name, declaredBy }: HeldMember): string {
  return declaredBy.kind === 'method' ? `parameter ${name}` : 'its type';
}
