import type { DeployableUnits } from './deployable-unit';
import type { Libraries } from './library';
import type { RelationOf } from './relation';

export function libraryRelationsOf(
  libraries: Libraries,
): RelationOf<'library_contains_block'>[] {
  return [...libraries.blocksByLibrary].flatMap(([from, blocks]) =>
    blocks.map((to) => ({ kind: 'library_contains_block', from, to })),
  );
}

export function unitRelationsOf(
  units: DeployableUnits,
): RelationOf<'unit_contains_module'>[] {
  return [...units.modulesByUnit].flatMap(([from, modules]) =>
    modules.map((to) => ({ kind: 'unit_contains_module', from, to })),
  );
}
