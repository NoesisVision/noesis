import type { Handler } from '#backend/app/handler';
import { NotFoundError } from '#backend/app/not-found-error';
import type { Change } from './change';
import type { ChangeId } from './change-id';
import { type ChangesRepository, getChangeOrThrow } from './changes.repository';

interface DeleteChange {
  id: ChangeId;
}

export type DeleteChangeHandler = Handler<DeleteChange, Change>;

export function deleteChangeHandler(
  changes: ChangesRepository,
): DeleteChangeHandler {
  return {
    async handle({ id }) {
      const change = await getChangeOrThrow(changes, id);
      if (!(await changes.delete(id))) throw new NotFoundError('change', id);
      return change;
    },
  };
}
