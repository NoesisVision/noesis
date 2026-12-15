import type { ChangeId } from '#backend/app/changes/change-id';
import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { SystemModel } from '#backend/app/system-model/system-model';
import type { SystemModelsReader } from '#backend/app/system-model/system-models.repository';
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
  systemModels: SystemModelsReader,
  change: ChangeId,
  id: DesignDocId,
): Promise<DesignOverScan> {
  const designDoc = await getDesignDocOrThrow(designDocs, changes, change, id);
  const scan = await systemModels.findNewest();
  return {
    scan,
    applied: applyDesignDoc(scan ?? emptyModelFor(designDoc.name), designDoc),
  };
}
