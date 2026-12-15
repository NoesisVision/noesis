import type { Handler } from '#backend/app/handler';
import { type Dependency, dependenciesOf } from './dependencies';
import type { SystemModelsReader } from './system-models.repository';

export type FindNewestDependenciesHandler = Handler<void, Dependency[] | null>;

export function findNewestDependenciesHandler(
  systemModels: SystemModelsReader,
): FindNewestDependenciesHandler {
  return {
    /** The dependencies of the model scanned last; `null` before the first scan. */
    handle: async () => {
      const newest = await systemModels.findNewest();
      return newest === null ? null : dependenciesOf(newest);
    },
  };
}
