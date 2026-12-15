import { useQuery } from '@tanstack/react-query';
import { LoadingPanel } from '#/shared/ui/loading-panel.tsx';
import { documentById } from '../documents.api.ts';
import { DocumentContent } from './document-content.tsx';

export function DocumentDetail({
  changeId,
  id,
}: {
  changeId: string;
  id: string;
}) {
  const query = useQuery(documentById(changeId, id));
  if (!query.isSuccess) return <LoadingPanel label="Loading document…" />;
  return <DocumentContent document={query.data} />;
}
