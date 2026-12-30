import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { Handler } from '#backend/app/handler';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import { dependenciesOf } from '#backend/app/system-model/dependencies';
import { withoutRemoved } from './apply-design-doc';
import type { DesignDocsReader } from './design-docs.repository';
import { designOverNewestScan } from './design-over-newest-scan';
import {
  type DesignedDependency,
  designedDependenciesOf,
} from './designed-dependency';
import { FindDesignDoc } from './find-design-doc';

export const FindDesignDocDependencies = FindDesignDoc;
export type FindDesignDocDependencies = FindDesignDoc;

export type FindDesignDocDependenciesHandler = Handler<
  FindDesignDocDependencies,
  DesignedDependency[]
>;

export function findDesignDocDependenciesHandler(
  designDocs: DesignDocsReader,
  changes: ChangesReader,
  systemModels: KnownSystemModels,
): FindDesignDocDependenciesHandler {
  return {
    handle: async ({ change, id }) => {
      const { scan, applied } = await designOverNewestScan(
        designDocs,
        changes,
        systemModels,
        change,
        id,
      );
      return designedDependenciesOf(
        scan === null ? [] : dependenciesOf(scan),
        dependenciesOf(withoutRemoved(applied)),
      );
    },
  };
}
