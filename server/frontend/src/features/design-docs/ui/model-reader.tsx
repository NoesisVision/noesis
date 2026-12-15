import { useMemo } from 'react';
import { outlineOf } from '../design-doc-outline.ts';
import type { DesignDocDetail } from '../design-docs.api.ts';
import { DesignDocWorkbench } from './design-doc-workbench.tsx';
import { ChangeMarksContext } from './element-details/change-marks-context.ts';
import type { ViewPlace } from './view-place.ts';

export function ModelReader({
  document,
  ...place
}: { document: DesignDocDetail['document'] } & ViewPlace) {
  const detail = useMemo(
    () =>
      ({
        document,
        outline: outlineOf(document).map((node) => ({
          ...node,
          change: 'unchanged' as const,
        })),
      }) satisfies DesignDocDetail,
    [document],
  );
  return (
    <ChangeMarksContext.Provider value={false}>
      <DesignDocWorkbench detail={detail} {...place} />
    </ChangeMarksContext.Provider>
  );
}
