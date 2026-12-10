import { DeployableUnitId, ModuleId } from '#backend/app/element-id';
import type { ScannedDeployableUnit } from '#backend/app/system-model/system-model';
import type { CodeArtifact } from '../code/code-index';
import { type BlocksByArtifact, artifactElementsOf } from './artifact';
import type { BuildContext } from './build-context';

export interface DeployableUnits {
  readonly records: readonly ScannedDeployableUnit[];
  readonly modulesByUnit: ReadonlyMap<DeployableUnitId, readonly ModuleId[]>;
}

export function deployableUnitsOf(
  declared: BlocksByArtifact,
  context: BuildContext,
): DeployableUnits {
  const units = artifactElementsOf(
    'deployableUnit',
    DeployableUnitId.of,
    context,
    () => true,
  );
  return {
    records: units.map(({ record }) => record),
    modulesByUnit: new Map(
      units.map(({ artifact, record }) => [
        record.id,
        modulesBuiltInto(artifact, declared, context),
      ]),
    ),
  };
}

function modulesBuiltInto(
  unit: CodeArtifact,
  declared: BlocksByArtifact,
  { code }: BuildContext,
): ModuleId[] {
  const modules = new Set<ModuleId>();
  for (const artifact of code.withSourceDependenciesOf(unit)) {
    for (const block of declared.get(artifact) ?? []) {
      for (
        let id: ModuleId | null = ModuleId.containing(block);
        id !== null && !modules.has(id);
        id = ModuleId.parentOf(id)
      ) {
        modules.add(id);
      }
    }
  }
  return [...modules];
}
