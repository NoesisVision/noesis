import type { BuildingBlockId } from '#backend/app/element-id';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

export function extendsRelationsOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): RelationOf<'extends'>[] {
  const relations: RelationOf<'extends'>[] = [];
  for (const { id: from, nodes } of blocks.found) {
    const extended = new Set<BuildingBlockId>();
    for (const type of nodes) {
      for (const ref of context.code.supertypesOf(type)) {
        if (ref.kind !== 'named') continue;
        const supertype = context.code.resolve(ref.type, type);
        const to = supertype === null ? null : blocks.ofNode(supertype);
        if (to === null || to === from || extended.has(to)) continue;
        extended.add(to);
        relations.push({ kind: 'extends', from, to });
      }
    }
  }
  return relations;
}
