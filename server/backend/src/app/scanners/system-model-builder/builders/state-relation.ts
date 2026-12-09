import { ElementName } from '#backend/app/element-id';
import { stateMembersOf } from '../queries/state-members';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

export function stateRelationsOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): RelationOf<'has_state'>[] {
  const relations: RelationOf<'has_state'>[] = [];
  for (const { id: from, nodes } of blocks.found) {
    for (const type of nodes) {
      for (const { declaredBy } of stateMembersOf(type, context.code)) {
        const resolved = blocks.typeResolver.resolve(
          declaredBy.type,
          declaredBy,
          'its type',
        );
        if (resolved === null) continue;
        const name = ElementName.safeParse(declaredBy.name);
        if (!name.success) {
          context.diagnostics.debug(
            `${declaredBy.id}: the state member name "${declaredBy.name}" is no element name; left out`,
            declaredBy,
          );
          continue;
        }
        relations.push({
          kind: 'has_state',
          from,
          to: resolved.ref,
          name: name.data,
          cardinality: resolved.cardinality,
        });
      }
    }
  }
  return relations;
}
