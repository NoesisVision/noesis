import {
  ArtifactName,
  type BuildingBlockId,
  type DeployableUnitId,
  type LibraryId,
} from '#backend/app/element-id';
import type { SourceLocation } from '#backend/app/system-model/system-model';
import type { CodeArtifact } from '../code/code-index';
import { artifactLocation } from '../shared/source-location';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';

export type BlocksByArtifact = ReadonlyMap<
  CodeArtifact,
  ReadonlySet<BuildingBlockId>
>;

export function blocksByArtifactOf(
  blocks: BuildingBlocks,
  { code }: BuildContext,
): BlocksByArtifact {
  const byArtifact = new Map<CodeArtifact, Set<BuildingBlockId>>();
  for (const { id, nodes } of blocks.found) {
    for (const type of nodes) {
      const artifact = code.artifactOf(type);
      const declared = byArtifact.get(artifact);
      if (declared === undefined) byArtifact.set(artifact, new Set([id]));
      else declared.add(id);
    }
  }
  return byArtifact;
}

type ArtifactRoleKind = 'library' | 'deployableUnit';

const ROLE_NAMES: Record<ArtifactRoleKind, string> = {
  library: 'library',
  deployableUnit: 'deployable unit',
};

export interface ArtifactElement<Id> {
  readonly artifact: CodeArtifact;
  readonly record: {
    readonly id: Id;
    readonly name: ArtifactName;
    readonly definition: null;
    readonly source: SourceLocation;
  };
}

/** The artifacts with the role, each under the id it is first to take. */
export function artifactElementsOf<Id extends LibraryId | DeployableUnitId>(
  role: ArtifactRoleKind,
  idOf: (name: ArtifactName) => Id,
  context: BuildContext,
  isWritten: (artifact: CodeArtifact, source: SourceLocation) => boolean,
): ArtifactElement<Id>[] {
  const firstWith = new Map<Id, CodeArtifact>();
  const elements: ArtifactElement<Id>[] = [];
  for (const artifact of context.code.artifacts()) {
    const marked = artifact[role];
    if (marked === null) continue;
    const source = artifactLocation(artifact.rootDirectory);
    if (!isWritten(artifact, source)) continue;
    const name = nameOf(artifact, role, marked.name, source, context);
    if (name === null) continue;
    const id = idOf(name);
    if (!claimId(firstWith, id, artifact, source, context)) continue;
    elements.push({
      artifact,
      record: { id, name, definition: null, source },
    });
  }
  return elements;
}

function nameOf(
  artifact: CodeArtifact,
  role: ArtifactRoleKind,
  override: string | null,
  source: SourceLocation,
  { diagnostics }: BuildContext,
): ArtifactName | null {
  if (override !== null) {
    const parsed = ArtifactName.safeParse(override);
    if (parsed.success) return parsed.data;
    diagnostics.infoAt(
      `${artifact.id}: the ${ROLE_NAMES[role]} name "${override}" is no artifact name (empty, padded, or with '|'); the artifact's name is used`,
      source,
    );
  }
  const own = ArtifactName.safeParse(artifact.name);
  if (own.success) return own.data;
  diagnostics.infoAt(
    `${artifact.id}: its name "${artifact.name}" is no artifact name (empty, padded, or with '|'); the ${ROLE_NAMES[role]} is dropped`,
    source,
  );
  return null;
}

function claimId<Id extends string>(
  firstWith: Map<Id, CodeArtifact>,
  id: Id,
  artifact: CodeArtifact,
  source: SourceLocation,
  { diagnostics }: BuildContext,
): boolean {
  const first = firstWith.get(id);
  if (first === undefined) {
    firstWith.set(id, artifact);
    return true;
  }
  diagnostics.infoAt(
    `${artifact.id} has the id ${id} of ${first.id}, which came first; dropped`,
    source,
  );
  return false;
}
