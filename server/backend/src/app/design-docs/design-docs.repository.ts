import type { ChangeId } from '#backend/app/changes/change-id';
import {
  type ChangesReader,
  getChangeOrThrow,
} from '#backend/app/changes/changes.repository';
import { NotFoundError } from '#backend/app/not-found-error';
import type { DesignDocument } from './design-doc';
import type { DesignDocId } from './design-doc-id';

export interface DesignDocsRepository {
  get(change: ChangeId, id: DesignDocId): Promise<DesignDocument | null>;

  list(change: ChangeId): Promise<DesignDocument[]>;

  create(change: ChangeId, designDoc: DesignDocument): Promise<boolean>;

  replace(change: ChangeId, designDoc: DesignDocument): Promise<boolean>;
}

export type DesignDocsReader = Pick<DesignDocsRepository, 'get' | 'list'>;

export async function getDesignDocOrThrow(
  designDocs: DesignDocsReader,
  changes: ChangesReader,
  change: ChangeId,
  id: DesignDocId,
): Promise<DesignDocument> {
  await getChangeOrThrow(changes, change);
  const found = await designDocs.get(change, id);
  if (found === null) throw new NotFoundError('design document', id, change);
  return found;
}
