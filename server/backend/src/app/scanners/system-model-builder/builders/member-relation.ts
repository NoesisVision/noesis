import { type BuildingBlockId, ElementName } from '#backend/app/element-id';
import type { TypeNode, TypeRef } from '../../code-parsers/code-model';
import { type HeldMember, heldMembersOf } from '../queries/held-members';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

type MemberRelation = RelationOf<'has_state'> | RelationOf<'has_collaborator'>;

/**
 * What every block holds, of any kind, as relations: the target decides
 * which. A member whose type is a data block or a primitive is state, one
 * whose type is a block that does work is a collaborator.
 */
export function memberRelationsOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): MemberRelation[] {
  const relations: MemberRelation[] = [];
  for (const { id: from, nodes } of blocks.found) {
    for (const type of nodes) {
      for (const member of heldMembersOf(type, context.code)) {
        const relation = relationOf(from, type, member, blocks, context);
        if (relation !== null) relations.push(relation);
      }
    }
  }
  return relations;
}

function relationOf(
  from: BuildingBlockId,
  holder: TypeNode,
  member: HeldMember,
  blocks: BuildingBlocks,
  context: BuildContext,
): MemberRelation | null {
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
  if (resolved === null) {
    reportWorkerOutOfReach(from, member, blocks, context);
    return null;
  }
  const worker = blocks.kinds.workerOf(resolved.ref);
  const name = ElementName.safeParse(codeName);
  if (!name.success) {
    context.diagnostics.debug(
      `${declaredBy.id}: the ${worker === null ? 'state member' : 'collaborator'} name "${codeName}" is no element name; left out`,
      declaredBy,
    );
    return null;
  }
  if (worker !== null) {
    return {
      kind: 'has_collaborator',
      from,
      to: worker,
      name: name.data,
      cardinality: resolved.cardinality,
    };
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

/**
 * A block that does work and holds another one inside a type the model has
 * no word for, a dictionary or a generic type of the code, is told so: the
 * collaborator is lost. A type that names only the holder itself is not one.
 */
function reportWorkerOutOfReach(
  from: BuildingBlockId,
  { name, type, declaredBy }: HeldMember,
  blocks: BuildingBlocks,
  context: BuildContext,
): void {
  if (!blocks.kinds.isWorker(from)) return;
  const worker = argumentsOf(type)
    .map((argument) => workerNamedBy(argument, declaredBy, blocks))
    .find((found) => found !== null && found !== from);
  if (worker === undefined || worker === null) return;
  context.diagnostics.debug(
    `${declaredBy.id}: ${name} holds ${worker} inside a type that is no collection or wrapper of the platform; no collaborator`,
    declaredBy,
  );
}

function workerNamedBy(
  ref: TypeRef,
  at: HeldMember['declaredBy'],
  blocks: BuildingBlocks,
): BuildingBlockId | null {
  const resolved = blocks.typeResolver.resolve(ref, at, null, 'platformTypes');
  if (resolved !== null) return blocks.kinds.workerOf(resolved.ref);
  for (const argument of argumentsOf(ref)) {
    const worker = workerNamedBy(argument, at, blocks);
    if (worker !== null) return worker;
  }
  return null;
}

function argumentsOf(ref: TypeRef): readonly TypeRef[] {
  if (ref.kind === 'named') return ref.typeArguments;
  return ref.kind === 'array' ? [ref.element] : [];
}
