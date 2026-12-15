import { z } from 'zod';
import {
  BuildingBlockDependsOnBuildingBlock,
  type Dependency,
  ModuleDependsOnModule,
} from '#backend/app/system-model/dependencies';
import { relationKeyOf } from '#backend/app/system-model/relation-key';

/*
 * What a design does to the dependencies: those of the model with the design
 * done, against those of the newest scan, each marked. The design itself
 * writes no dependency; it changes what they follow from.
 */

const DependencyStatus = z
  .enum(['added', 'kept', 'removed'])
  .describe(
    "What the design does to the dependency: 'added' when only the model with the design done gives it, 'kept' when the newest scan gives it too, 'removed' when only the scan gives it. An added or kept dependency carries the design's `via`, a removed one the scan's.",
  );

export const DesignedDependency = z
  .discriminatedUnion('kind', [
    BuildingBlockDependsOnBuildingBlock.extend({ status: DependencyStatus }),
    ModuleDependsOnModule.extend({ status: DependencyStatus }),
  ])
  .describe('A dependency, and what the design does to it.');
export type DesignedDependency = z.infer<typeof DesignedDependency>;

/**
 * The dependencies with the design done, each marked against the scan's,
 * in their order; then the scan's the design takes away, in the scan's.
 */
export function designedDependenciesOf(
  before: readonly Dependency[],
  after: readonly Dependency[],
): DesignedDependency[] {
  const keysBefore = new Set(before.map(relationKeyOf));
  const keysAfter = new Set(after.map(relationKeyOf));
  return [
    ...after.map((dependency): DesignedDependency => ({
      ...dependency,
      status: keysBefore.has(relationKeyOf(dependency)) ? 'kept' : 'added',
    })),
    ...before
      .filter((dependency) => !keysAfter.has(relationKeyOf(dependency)))
      .map((dependency): DesignedDependency => ({
        ...dependency,
        status: 'removed',
      })),
  ];
}
