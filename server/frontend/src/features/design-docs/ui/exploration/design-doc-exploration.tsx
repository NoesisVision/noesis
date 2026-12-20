import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  useViews,
  ViewsExploration,
} from '#/features/system-model/system-model-explorer.ts';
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
  const ready = !scanned.isPending;
  const overlay = useQuery({
    ...designDocOverlay(changeId, id, scan),
    enabled: ready,
  });
  const dependencies = useQuery({
    ...designDocDependencies(changeId, id, scan),
    enabled: ready,
  });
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
  const overlay = useMemo(() => overlayOf(applied), [applied]);
  const [opensOn] = useState(() => opensOnOf(overlay));
  const design = useMemo(
    () => ({
      document: readingOf(document, designOf(overlay.model)),
      changes: overlay.changes,
      designed: overlay.designed,
    }),
    [document, overlay],
  );
  const drawn = useMemo(
    () => dependencies.filter(({ status }) => status !== 'removed'),
    [dependencies],
  );
  const kept = useViews({ changeId, docId: document.id });
  const [slice, setSlice] = useState<string | null>(null);
  if (kept.isPending) return <LoadingPanel label="Loading the views…" />;
  return (
    <ViewsExploration
      model={overlay.model}
      dependencies={drawn}
      slice={slice}
      onSlice={setSlice}
      kept={kept}
      diagramId={`design-doc.${changeId}.${document.id}`}
      opensOn={opensOn}
      design={design}
    />
  );
}
