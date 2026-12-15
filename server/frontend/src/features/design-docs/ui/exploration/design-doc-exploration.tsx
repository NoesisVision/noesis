import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ExplorationView } from '#/features/system-model/system-model-explorer.ts';
import { newestSystemModel } from '#/features/system-model/system-model.api.ts';
import { designOf } from '#/features/system-model/system-model.model.ts';
import { Text } from '#/shared/design-system/text.tsx';
import { LoadingPanel } from '#/shared/ui/loading-panel.tsx';
import type { AppliedDesign } from '#backend/app/design-docs/apply-design-doc.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { DesignedDependency } from '#backend/app/design-docs/designed-dependency.ts';
import { opensOnOf, overlayOf, readingOf } from '../../design-doc-overlay.ts';
import {
  type DesignDocDetail,
  designDocDependencies,
  designDocOverlay,
} from '../../design-docs.api.ts';

/*
 * The design explored as the system model is: drawn among the elements of
 * the model it changes, the newest scan with the design applied to it, as
 * the backend applies it. It opens on what the design touches and what
 * holds it; the reader brings in the rest of the model around it, by name,
 * by relation, by slot, as on the system model's own exploration. What
 * depends on what is drawn as it would be with the design done. The diagram
 * is kept for the document, apart from any scan's.
 *
 * Mount it under the document's id, as the other views are.
 */
export function DesignDocExploration({
  changeId,
  detail,
}: {
  changeId: string;
  detail: DesignDocDetail;
}) {
  const scanned = useQuery(newestSystemModel);
  const scan = scanned.data?.id ?? null;
  const id = detail.document.id;
  // Read over the scan the page holds, once it holds one or knows there is none.
  const ready = !scanned.isPending;
  const overlay = useQuery({
    ...designDocOverlay(changeId, id, scan),
    enabled: ready,
  });
  const dependencies = useQuery({
    ...designDocDependencies(changeId, id, scan),
    enabled: ready,
  });
  // A failed first read is thrown to the route's boundary (the query
  // client's `throwOnError`); a failed refetch keeps what is on screen.
  if (overlay.data === undefined || dependencies.data === undefined)
    return <LoadingPanel label="Loading the system model…" />;
  return (
    <>
      {scan === null && (
        <Text size="sm" c="dimmed">
          No system model is scanned yet, so only the design is drawn. Scan the
          system model to bring in what the design touches.
        </Text>
      )}
      <OverlaidExploration
        // A new scan is another model under the design: drawn afresh.
        key={scan ?? 'no-scan'}
        changeId={changeId}
        document={detail.document}
        applied={overlay.data}
        dependencies={dependencies.data}
      />
    </>
  );
}

function OverlaidExploration({
  changeId,
  document,
  applied,
  dependencies,
}: {
  changeId: string;
  document: DesignDocumentInput;
  applied: AppliedDesign;
  dependencies: readonly DesignedDependency[];
}) {
  // Redrawn as the design is edited, in this view or another, without
  // starting the diagram again.
  const overlay = useMemo(() => overlayOf(applied), [applied]);
  // What it opens on is read once: a diagram with steps kept opens on those.
  const [opensOn] = useState(() => opensOnOf(overlay));
  // Its cards say what it does to them, and what it speaks of is read from
  // it — among the model, so a block it changes still reads with what the
  // model gives it and the design leaves unsaid.
  const design = useMemo(
    () => ({
      document: readingOf(document, designOf(overlay.model)),
      changes: overlay.changes,
      designed: overlay.designed,
    }),
    [document, overlay],
  );
  // The dependencies with the design done: those it takes away are gone.
  const drawn = useMemo(
    () => dependencies.filter(({ status }) => status !== 'removed'),
    [dependencies],
  );
  return (
    <ExplorationView
      model={overlay.model}
      diagramId={`design-doc.${changeId}.${document.id}`}
      opensOn={opensOn}
      design={design}
      dependencies={drawn}
    />
  );
}
