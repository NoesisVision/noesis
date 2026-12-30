import type { Handler } from '#backend/app/handler';
import { NotFoundError } from '#backend/app/not-found-error';
import { withoutChange } from '#backend/app/problems-and-decisions/problems-and-decisions';
import type { ProblemsAndDecisionsRepository } from '#backend/app/problems-and-decisions/problems-and-decisions.repository';
import type { Change } from './change';
import type { ChangeId } from './change-id';
import { type ChangesRepository, getChangeOrThrow } from './changes.repository';

interface DeleteChange {
  id: ChangeId;
}

export type DeleteChangeHandler = Handler<DeleteChange, Change>;

export function deleteChangeHandler(
  changes: ChangesRepository,
  problemsAndDecisions: ProblemsAndDecisionsRepository,
): DeleteChangeHandler {
  return {
    async handle({ id }) {
      const change = await getChangeOrThrow(changes, id);
      if (!(await changes.delete(id))) throw new NotFoundError('change', id);
      await problemsAndDecisions.update((known) => withoutChange(known, id));
      return change;
    },
  };
}
