import { IconPackage, IconStack2 } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import type { Slice } from '../../system-model-exploration.ts';
import classes from './exploration.module.css';

/** The whole model, rather than one slice of it: no element's id. */
const ALL = 'all';

const ICONS = {
  layer: IconStack2,
  deployable_unit: IconPackage,
} as const satisfies Record<Slice['kind'], unknown>;

/**
 * Which diagram is on the canvas: the whole model's, or one layer's or
 * deployable unit's. It is drawn anew with the diagram it switches to, so
 * a reader going along it with the arrow keys is given the focus back.
 */
export function SliceSwitch({
  slices,
  slice,
  onSlice,
  focused,
}: {
  slices: readonly Slice[];
  /** The slice shown; null for the whole model. */
  slice: string | null;
  /** `byKeys` when it was switched from the keyboard. */
  onSlice: (slice: string | null, byKeys: boolean) => void;
  focused: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focused)
      host.current
        ?.querySelector<HTMLInputElement>('input:checked')
        ?.focus({ preventScroll: true });
  }, [focused]);
  return (
    <Box ref={host} className={`nowheel nopan ${classes.slices}`}>
      <SegmentedControl
        aria-label="Show the diagram of"
        value={slice ?? ALL}
        onChange={(value) =>
          onSlice(
            value === ALL ? null : value,
            host.current?.querySelector(':focus-visible') != null,
          )
        }
        data={[
          { value: ALL, label: 'All' },
          ...slices.map(({ id, kind, name }) => {
            const Icon = ICONS[kind];
            return {
              value: id,
              label: (
                <Group gap={6} wrap="nowrap">
                  <Icon size={16} stroke={1.6} aria-hidden />
                  {name}
                </Group>
              ),
            };
          }),
        ]}
      />
    </Box>
  );
}
