import { useMemo, useState } from 'react';
import type { Dependency } from '#backend/app/system-model/dependencies.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { slicesOf } from '../../system-model-exploration.ts';
import { sliceDiagramId } from './exploration-steps.ts';
import { ExplorationView } from './exploration-view.tsx';
import { SliceSwitch } from './slice-switch.tsx';

export function SlicedExploration({
  model,
  dependencies,
  slice,
  onSlice,
}: {
  model: SystemModel;
  dependencies: readonly Dependency[] | undefined;
  slice: string | null;
  onSlice: (slice: string | null) => void;
}) {
  const slices = useMemo(() => slicesOf(model), [model]);
  const shown = slices.find(({ id }) => id === slice) ?? null;
  const [switched, setSwitched] = useState<'keys' | 'pointer' | null>(null);
  const [expanded, setExpanded] = useState(false);
  return (
    <ExplorationView
      key={shown?.id ?? ''}
      model={model}
      dependencies={dependencies}
      diagramId={shown === null ? model.id : sliceDiagramId(model.id, shown.id)}
      opensOn={shown?.holds}
      arriving={switched !== null}
      corner={
        slices.length === 0 ? undefined : (
          <SliceSwitch
            slices={slices}
            slice={shown?.id ?? null}
            focused={switched === 'keys'}
            expanded={expanded}
            onExpanded={setExpanded}
            onSlice={(next, byKeys) => {
              setSwitched(byKeys ? 'keys' : 'pointer');
              onSlice(next);
            }}
          />
        )
      }
    />
  );
}
