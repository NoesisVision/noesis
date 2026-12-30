import { type LibraryId, ModuleId } from '#backend/app/element-id';
import type { BlocksByArtifact } from './artifact';
import type { BuildContext } from './build-context';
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

export function embedsRelationsOf(
  libraries: Libraries,
  declared: BlocksByArtifact,
  { code }: BuildContext,
): RelationOf<'module_embeds_library'>[] {
  const embeddedBy = new Map<ModuleId, Set<LibraryId>>();
  for (const [artifact, blocks] of declared) {
    const embedded = code
      .sourceDependenciesOf(artifact)
      .flatMap((dependency) => libraries.byArtifact.get(dependency) ?? []);
    for (const block of blocks) {
      const module = ModuleId.containing(block);
      const known = embeddedBy.get(module) ?? new Set();
      embeddedBy.set(module, known);
      for (const library of embedded) known.add(library);
    }
  }
  return [...embeddedBy].flatMap(([from, embedded]) =>
    [...embedded].map((to) => ({ kind: 'module_embeds_library', from, to })),
  );
}
