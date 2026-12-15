import { useMemo, useState } from 'react';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { slicesOf } from '../../system-model-exploration.ts';
import { sliceDiagramId } from './exploration-steps.ts';
import { ExplorationView } from './exploration-view.tsx';
import { SliceSwitch } from './slice-switch.tsx';

/*
 * The scanned model explored whole, or one layer or deployable unit at a
 * time. Each is a diagram of its own: what the reader moves, adds or takes
 * off in one stays in that one. A slice opens on all it holds.
 */
export function SlicedExploration({
  model,
  slice,
  onSlice,
}: {
  model: SystemModel;
  /** The slice shown, by its element's id; none, or one the scan no longer finds, is the whole model. */
  slice: string | null;
  onSlice: (slice: string | null) => void;
}) {
  const slices = useMemo(() => slicesOf(model), [model]);
  const shown = slices.find(({ id }) => id === slice) ?? null;
  // How the reader last switched: the diagram it brought comes in moving.
  const [switched, setSwitched] = useState<'keys' | 'pointer' | null>(null);
  // Kept here, as the switch is drawn anew with each diagram: choosing one
  // does not fold it.
  const [expanded, setExpanded] = useState(false);
  return (
    <ExplorationView
      key={shown?.id ?? ''}
      model={model}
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
