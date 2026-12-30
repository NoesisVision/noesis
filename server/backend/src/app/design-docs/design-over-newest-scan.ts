import type { ChangeId } from '#backend/app/changes/change-id';
import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import type { SystemModel } from '#backend/app/system-model/system-model';
import {
  type AppliedDesign,
  applyDesignDoc,
  emptyModelFor,
} from './apply-design-doc';
import type { DesignDocId } from './design-doc-id';
import {
  type DesignDocsReader,
  getDesignDocOrThrow,
} from './design-docs.repository';

export interface DesignOverScan {
  scan: SystemModel | null;
  applied: AppliedDesign;
}

export async function designOverNewestScan(
  designDocs: DesignDocsReader,
  changes: ChangesReader,
  systemModels: KnownSystemModels,
  change: ChangeId,
  id: DesignDocId,
): Promise<DesignOverScan> {
  const designDoc = await getDesignDocOrThrow(designDocs, changes, change, id);
  const scan = await systemModels.findNewest();
  const designedOn = await systemModels.findNewestToDesignOn({
    change,
    designDoc: id,
    changes: designDoc,
  });
  return {
    scan,
    applied: applyDesignDoc(
      designedOn ?? emptyModelFor(designDoc.name),
      designDoc,
    ),
  };
}
