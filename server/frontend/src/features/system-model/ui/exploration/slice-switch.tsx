import { IconChevronLeft, IconPackage, IconStack2 } from '@tabler/icons-react';
import { useEffect, useId, useRef } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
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
 * deployable unit's. Folded, it is the layers' icon alone; the same button
 * folds it again, and choosing leaves it open. It is drawn anew with the
 * diagram it switches to, so a reader going along it with the arrow keys is
 * given the focus back.
 */
export function SliceSwitch({
  slices,
  slice,
  onSlice,
  focused,
  expanded,
  onExpanded,
}: {
  slices: readonly Slice[];
  /** The slice shown; null for the whole model. */
  slice: string | null;
  /** `byKeys` when it was switched from the keyboard. */
  onSlice: (slice: string | null, byKeys: boolean) => void;
  focused: boolean;
  /** Open on its choices, rather than folded into its icon. */
  expanded: boolean;
  onExpanded: (expanded: boolean) => void;
}) {
  const choices = useId();
  // Folded, its choices are out of sight: the button says which is shown.
  const shown = slices.find(({ id }) => id === slice);
  const label = expanded
    ? 'Collapse layers'
    : shown === undefined
      ? 'Show layers'
      : `Show layers (${shown.name} is shown)`;
  const ToggleIcon = expanded ? IconChevronLeft : IconStack2;
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focused)
      host.current
        ?.querySelector<HTMLInputElement>('input:checked')
        ?.focus({ preventScroll: true });
  }, [focused]);
  return (
    <Box
      className={`nowheel nopan ${classes.slices}`}
      data-expanded={expanded || undefined}
    >
      <Tooltip label={label} position="bottom">
        <ActionIcon
          variant="subtle"
          color="gray"
          size={36}
          radius={10}
          m={4}
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={choices}
          onClick={() => onExpanded(!expanded)}
        >
          <ToggleIcon size={18} stroke={1.6} aria-hidden />
        </ActionIcon>
      </Tooltip>
      <Box
        ref={host}
        id={choices}
        className={classes.sliceChoices}
        inert={!expanded}
      >
        <SegmentedControl
          aria-label="Show the diagram of"
          // Its full width however little of it shows, so it never reflows.
          miw="max-content"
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
    </Box>
  );
}
