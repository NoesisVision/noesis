import { type BuildingBlockId, LibraryId } from '#backend/app/element-id';
import type { ScannedLibrary } from '#backend/app/system-model/system-model';
import { type BlocksByArtifact, artifactElementsOf } from './artifact';
import type { BuildContext } from './build-context';

export interface Libraries {
  readonly records: readonly ScannedLibrary[];
  readonly blocksByLibrary: ReadonlyMap<LibraryId, readonly BuildingBlockId[]>;
}

export function librariesOf(
  declared: BlocksByArtifact,
  context: BuildContext,
): Libraries {
  const libraries = artifactElementsOf(
    'library',
    LibraryId.of,
    context,
    (artifact, source) => {
      if (declared.has(artifact)) return true;
      context.diagnostics.debugAt(
        `${artifact.id}: library with no building block; not written`,
        source,
      );
      return false;
    },
  );
  return {
    records: libraries.map(({ record }) => record),
    blocksByLibrary: new Map(
      libraries.map(({ artifact, record }) => [
        record.id,
        [...(declared.get(artifact) ?? [])],
      ]),
    ),
  };
}
