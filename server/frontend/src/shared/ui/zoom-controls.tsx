import {
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
  IconZoomScan,
} from '@tabler/icons-react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { type Store, useStoreValue } from '#/shared/store.ts';
import classes from './zoom-controls.module.css';

const ICON_SIZE = { md: 16, lg: 20 } as const;
const GAP = { md: 4, lg: 'xs' } as const;

type Zoom = number | Pick<Store<number>, 'get' | 'subscribe'>;

const STILL = { subscribe: () => () => {} };

function Level({ zoom, large }: { zoom: Zoom; large: boolean }) {
  const scale = useStoreValue(
    typeof zoom === 'number' ? { ...STILL, get: () => zoom } : zoom,
    (value) => Math.round(value * 100),
  );
  return (
    <Text
      component="output"
      size={large ? 'sm' : 'xs'}
      className={classes.level}
    >
      {`${scale}%`}
    </Text>
  );
}

export function ZoomControls({
  zoom,
  onZoomOut,
  onZoomIn,
  onFit,
  onActualSize,
  size = 'md',
  disabled = false,
  quiet = false,
}: {
  zoom: Zoom;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
  onActualSize?: () => void;
  size?: keyof typeof ICON_SIZE;
  disabled?: boolean;
  quiet?: boolean;
}) {
  const button = quiet
    ? ({ variant: 'subtle', color: 'gray', size: 'lg', disabled } as const)
    : ({ variant: 'default', size, disabled } as const);
  const icon = { size: ICON_SIZE[size], stroke: 1.6, 'aria-hidden': true };
  return (
    <Group
      renderRoot={(props) => <fieldset {...props} />}
      gap={GAP[size]}
      wrap="nowrap"
      m={0}
      p={0}
      bd={0}
      miw={0}
      data-size={size}
      className={quiet ? classes.pill : undefined}
    >
      <VisuallyHidden component="legend">Zoom</VisuallyHidden>
      <ActionIcon
        {...button}
        aria-label="Zoom out"
        title="Zoom out"
        onClick={onZoomOut}
      >
        <IconZoomOut {...icon} />
      </ActionIcon>
      <Level zoom={zoom} large={size === 'lg'} />
      <ActionIcon
        {...button}
        aria-label="Zoom in"
        title="Zoom in"
        onClick={onZoomIn}
      >
        <IconZoomIn {...icon} />
      </ActionIcon>
      <ActionIcon
        {...button}
        aria-label="Fit to view"
        title="Fit to view"
        onClick={onFit}
      >
        <IconZoomScan {...icon} />
      </ActionIcon>
      {onActualSize !== undefined && (
        <ActionIcon
          {...button}
          aria-label="Actual size"
          title="Actual size"
          onClick={onActualSize}
        >
          <IconZoomReset {...icon} />
        </ActionIcon>
      )}
    </Group>
  );
}
