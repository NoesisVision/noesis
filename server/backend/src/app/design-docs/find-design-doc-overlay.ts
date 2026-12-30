import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { Handler } from '#backend/app/handler';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import type { AppliedDesign } from './apply-design-doc';
import type { DesignDocsReader } from './design-docs.repository';
import { designOverNewestScan } from './design-over-newest-scan';
import { FindDesignDoc } from './find-design-doc';

export const FindDesignDocOverlay = FindDesignDoc;
export type FindDesignDocOverlay = FindDesignDoc;

export type FindDesignDocOverlayHandler = Handler<
  FindDesignDocOverlay,
  AppliedDesign
>;

export function findDesignDocOverlayHandler(
  designDocs: DesignDocsReader,
  changes: ChangesReader,
  systemModels: KnownSystemModels,
): FindDesignDocOverlayHandler {
  return {
    handle: async ({ change, id }) =>
      (
        await designOverNewestScan(
          designDocs,
          changes,
          systemModels,
          change,
          id,
        )
      ).applied,
  };
}
