import { ModuleId } from '#backend/app/element-id';
import type { ScannedDomainModule } from '#backend/app/system-model/system-model';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

export function containsRelationsOf(
  modules: readonly ScannedDomainModule[],
  blocks: BuildingBlocks,
): RelationOf<'module_contains_module' | 'module_contains_block'>[] {
  const relations: RelationOf<
    'module_contains_module' | 'module_contains_block'
  >[] = [];
  for (const { id } of modules) {
    const parent = ModuleId.parentOf(id);
    if (parent !== null) {
      relations.push({ kind: 'module_contains_module', from: parent, to: id });
    }
  }
  for (const { id } of blocks.records) {
    relations.push({
      kind: 'module_contains_block',
      from: ModuleId.containing(id),
      to: id,
    });
  }
  return relations;
}
