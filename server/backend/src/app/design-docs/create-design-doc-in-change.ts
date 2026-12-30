import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import {
  type ChangesReader,
  getChangeOrThrow,
} from '#backend/app/changes/changes.repository';
import type { Clock } from '#backend/app/clock';
import type { Handler } from '#backend/app/handler';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import { withDesignDoc } from '#backend/app/problems-and-decisions/problems-and-decisions';
import type { ProblemsAndDecisionsRepository } from '#backend/app/problems-and-decisions/problems-and-decisions.repository';
import { createAtFreeSlugId } from '#backend/app/slug-id';
import {
  type DesignDocument,
  DesignDocumentContent,
  implementedAtOf,
} from './design-doc';
import { DesignDocId } from './design-doc-id';
import { type DesignDocSummary, summarize } from './design-doc-summary';
import type { DesignDocsRepository } from './design-docs.repository';
import { assertDesignDocFollowsRules } from './invalid-design-doc-error';

export const CreateDesignDocInChange = z.object({
  change: ChangeId,
  designDoc: DesignDocumentContent,
});
export type CreateDesignDocInChange = z.infer<typeof CreateDesignDocInChange>;

export type CreateDesignDocInChangeHandler = Handler<
  CreateDesignDocInChange,
  DesignDocSummary
>;

export function createDesignDocInChangeHandler(
  designDocs: DesignDocsRepository,
  changes: ChangesReader,
  systemModels: KnownSystemModels,
  problemsAndDecisions: ProblemsAndDecisionsRepository,
  clock: Clock,
): CreateDesignDocInChangeHandler {
  return {
    async handle({ change, designDoc }) {
      await getChangeOrThrow(changes, change);
      assertDesignDocFollowsRules(
        designDoc,
        'agent',
        await systemModels.findNewestToDesignOn(),
      );
      const implementedAt = implementedAtOf(designDoc, null, clock);
      const at = (id: DesignDocId): DesignDocument => ({
        id,
        ...designDoc,
        implementedAt,
      });
      const id = await createAtFreeSlugId(
        DesignDocId,
        designDoc.name,
        clock.today(),
        (candidate) => designDocs.create(change, at(candidate)),
      );
      await problemsAndDecisions.update((known) =>
        withDesignDoc(known, { change, designDoc: id }, null, designDoc),
      );
      return summarize(at(id));
    },
  };
}
