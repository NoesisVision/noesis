import { BuildingBlockId } from '#backend/app/element-id';
import type { Behaviors } from './behavior';
import type { RelationOf } from './relation';

export function exposesRelationsOf(
  behaviors: Behaviors,
): RelationOf<'exposes'>[] {
  return behaviors.records.map(({ id }) => ({
    kind: 'exposes',
    from: BuildingBlockId.containing(id),
    to: id,
  }));
}
