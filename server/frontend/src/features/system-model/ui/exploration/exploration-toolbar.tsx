import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconChevronDown,
  IconEye,
  IconRoute,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { DesignDocsIcon } from '#/features/design-docs/design-docs.model.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Badge } from '#/shared/design-system/badge.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import {
  CanvasToolbar,
  ToolbarDivider,
  ToolbarOptions,
  ToolbarPill,
} from '#/shared/ui/canvas-toolbar.tsx';
import { IconAutoPlace } from '#/shared/ui/icons/icons.ts';
import { ONLY_THE_DESIGN, REORDER_DIAGRAM } from './reach-words.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

export interface Drawing {
  orthogonal: boolean;
  animated: boolean;
}

export function ExplorationToolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  visibility,
  onVisibility,
  veiledCount,
  visibilityPanel,
  drawing,
  onDrawing,
  onAutoPlace,
  onlyDesign,
  find,
  children,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  visibility: boolean;
  onVisibility: (open: boolean) => void;
  veiledCount: number;
  visibilityPanel: ReactNode;
  drawing: Drawing;
  onDrawing: (drawing: Drawing) => void;
  onAutoPlace: () => void;
  onlyDesign?: { onShow: () => void; drawn: boolean };
  find: ReactNode;
  children: ReactNode;
}) {
  const set = (change: Partial<Drawing>) =>
    onDrawing({ ...drawing, ...change });
  const surface = useThemedSurface(
    'visibility',
    `nowheel nopan ${classes.visibility}`,
  );
  return (
    <CanvasToolbar end={children}>
      <ToolbarPill>
        <Tooltip label="Undo">
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label="Undo"
            disabled={!canUndo}
            onClick={onUndo}
          >
            <IconArrowBackUp size={18} stroke={1.6} aria-hidden />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Redo">
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label="Redo"
            disabled={!canRedo}
            onClick={onRedo}
          >
            <IconArrowForwardUp size={18} stroke={1.6} aria-hidden />
          </ActionIcon>
        </Tooltip>
      </ToolbarPill>
      <ToolbarDivider />
      {find}
      <ToolbarDivider />
      <Popover
        opened={visibility}
        onChange={onVisibility}
        position="bottom-start"
        offset={8}
        shadow="md"
        trapFocus
        returnFocus
        clickOutsideEvents={['pointerdown']}
      >
        <Popover.Target>
          <Button
            variant={visibility ? 'light' : 'subtle'}
            color={visibility ? undefined : 'gray'}
            aria-haspopup="dialog"
            aria-expanded={visibility}
            onClick={() => onVisibility(!visibility)}
            leftSection={<IconEye size={16} stroke={1.6} aria-hidden />}
            rightSection={
              <IconChevronDown
                size={14}
                stroke={1.6}
                aria-hidden
                className={classes.chevron}
                data-open={visibility || undefined}
              />
            }
          >
            Visibility
            {veiledCount > 0 && (
              <Badge component="span" size="sm" ml={8} tt="none">
                {`${veiledCount} ${veiledCount === 1 ? 'kind' : 'kinds'} hidden`}
              </Badge>
            )}
          </Button>
        </Popover.Target>
        <Popover.Dropdown p={0} aria-label="Visibility" {...surface}>
          {visibilityPanel}
        </Popover.Dropdown>
      </Popover>
      <ToolbarOptions
        label="Edges"
        icon={IconRoute}
        title="How the edges run"
        options={[
          {
            label: 'Orthogonal edges',
            checked: drawing.orthogonal,
            onChange: (orthogonal) => set({ orthogonal }),
          },
          {
            label: 'Animate edges',
            checked: drawing.animated,
            onChange: (animated) => set({ animated }),
          },
        ]}
      />
      <ToolbarDivider />
      <Button
        variant="subtle"
        color="gray"
        leftSection={<IconAutoPlace size={16} stroke={1.6} aria-hidden />}
        onClick={onAutoPlace}
      >
        {REORDER_DIAGRAM}
      </Button>
      {onlyDesign !== undefined && (
        <Button
          variant="subtle"
          color="gray"
          leftSection={<DesignDocsIcon size={16} stroke={1.6} aria-hidden />}
          disabled={onlyDesign.drawn}
          onClick={onlyDesign.onShow}
        >
          {ONLY_THE_DESIGN}
        </Button>
      )}
    </CanvasToolbar>
  );
}
