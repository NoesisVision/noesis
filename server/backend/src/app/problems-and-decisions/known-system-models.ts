import { emptyModelFor } from '#backend/app/design-docs/apply-design-doc';
import type { DesignChanges } from '#backend/app/design-docs/design-doc';
import type { SystemModel } from '#backend/app/system-model/system-model';
import type { SystemModelsReader } from '#backend/app/system-model/system-models.repository';
import {
  type DesignDocPlace,
  holdsAny,
  joinedTo,
  withDesignDoc,
} from './problems-and-decisions';
import type { ProblemsAndDecisionsReader } from './problems-and-decisions.repository';

export interface KnownSystemModels extends SystemModelsReader {
  findNewestToDesignOn(design?: SavedDesign): Promise<SystemModel | null>;
}

interface SavedDesign extends DesignDocPlace {
  changes: DesignChanges;
}

export function knownSystemModels(
  scans: SystemModelsReader,
  problemsAndDecisions: ProblemsAndDecisionsReader,
): KnownSystemModels {
  return {
    async findNewest() {
      const scan = await scans.findNewest();
      return scan === null
        ? null
        : joinedTo(scan, await problemsAndDecisions.get());
    },
    async findNewestToDesignOn(design) {
      const scan = await scans.findNewest();
      const stored = await problemsAndDecisions.get();
      const known =
        design === undefined
          ? stored
          : withDesignDoc(stored, design, design.changes, null);
      return scan === null && !holdsAny(known)
        ? null
        : joinedTo(scan ?? emptyModelFor(''), known);
    },
  };
}
