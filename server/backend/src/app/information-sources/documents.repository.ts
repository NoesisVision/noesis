import type { ChangeId } from '#backend/app/changes/change-id';
import {
  type ChangesReader,
  getChangeOrThrow,
} from '#backend/app/changes/changes.repository';
import { NotFoundError } from '#backend/app/not-found-error';
import type { Document } from './document';
import type { DocumentId } from './document-id';

export interface DocumentsRepository {
  get(change: ChangeId, id: DocumentId): Promise<Document | null>;

  list(change: ChangeId): Promise<Document[]>;

  create(change: ChangeId, document: Document): Promise<boolean>;

  replace(change: ChangeId, document: Document): Promise<boolean>;

  delete(change: ChangeId, id: DocumentId): Promise<boolean>;
}

export type DocumentsReader = Pick<DocumentsRepository, 'get' | 'list'>;

export async function getDocumentOrThrow(
  documents: DocumentsReader,
  changes: ChangesReader,
  change: ChangeId,
  id: DocumentId,
): Promise<Document> {
  await getChangeOrThrow(changes, change);
  const found = await documents.get(change, id);
  if (found === null) throw new NotFoundError('document', id, change);
  return found;
}
