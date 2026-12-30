import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { Clock } from '#backend/app/clock';
import type { Handler } from '#backend/app/handler';
import { NotFoundError } from '#backend/app/not-found-error';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import { withDesignDoc } from '#backend/app/problems-and-decisions/problems-and-decisions';
import type { ProblemsAndDecisionsRepository } from '#backend/app/problems-and-decisions/problems-and-decisions.repository';
import {
  type DesignDocument,
  DesignDocumentContent,
  implementedAtOf,
} from './design-doc';
import { DesignDocFieldAuthor } from './design-doc-field';
import { DesignDocId } from './design-doc-id';
import { type DesignDocSummary, summarize } from './design-doc-summary';
import {
  type DesignDocsRepository,
  getDesignDocOrThrow,
} from './design-docs.repository';
import { assertDesignDocFollowsRules } from './invalid-design-doc-error';

export const UpdateDesignDocInChange = z.object({
  change: ChangeId,
  id: DesignDocId,
  designDoc: DesignDocumentContent,
  writer: DesignDocFieldAuthor,
});
export type UpdateDesignDocInChange = z.infer<typeof UpdateDesignDocInChange>;

export type UpdateDesignDocInChangeHandler = Handler<
  UpdateDesignDocInChange,
  DesignDocSummary
>;

export function updateDesignDocInChangeHandler(
  designDocs: DesignDocsRepository,
  changes: ChangesReader,
  systemModels: KnownSystemModels,
  problemsAndDecisions: ProblemsAndDecisionsRepository,
  clock: Clock,
): UpdateDesignDocInChangeHandler {
  return {
    async handle({ change, id, designDoc, writer }) {
      const before = await getDesignDocOrThrow(designDocs, changes, change, id);
      const place = { change, designDoc: id };
      assertDesignDocFollowsRules(
        designDoc,
        writer,
        await systemModels.findNewestToDesignOn({ ...place, changes: before }),
        before,
      );
      const updated: DesignDocument = {
        id,
        ...designDoc,
        implementedAt: implementedAtOf(designDoc, before, clock),
      };
      if (!(await designDocs.replace(change, updated))) {
        throw new NotFoundError('design document', id, change);
      }
      await problemsAndDecisions.update((known) =>
        withDesignDoc(known, place, before, updated),
      );
      return summarize(updated);
    },
  };
}
