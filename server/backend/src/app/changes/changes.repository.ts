import { NotFoundError } from '#backend/app/not-found-error';
import type { Change } from './change';
import type { ChangeId } from './change-id';

export interface ChangesRepository {
  get(id: ChangeId): Promise<Change | null>;

  list(): Promise<Change[]>;

  create(change: Change): Promise<boolean>;

  replace(change: Change): Promise<boolean>;

  delete(id: ChangeId): Promise<boolean>;
}

export type ChangesReader = Pick<ChangesRepository, 'get' | 'list'>;

export async function getChangeOrThrow(
  changes: ChangesReader,
  id: ChangeId,
): Promise<Change> {
  const found = await changes.get(id);
  if (found === null) throw new NotFoundError('change', id);
  return found;
}
