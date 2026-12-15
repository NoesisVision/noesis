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

/** A design document and the newest scan under it, read together. */
export interface DesignOverScan {
  /** The model scanned last; `null` before the first scan. */
  scan: SystemModel | null;
  /** The design applied to the scan, or to nothing when there is none. */
  applied: AppliedDesign;
}

/**
 * The design document at `id` applied to the model scanned last: what the
 * page draws, and what a design's dependencies are read off. Before the
 * first scan the design is applied to an empty model named after it.
 */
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
