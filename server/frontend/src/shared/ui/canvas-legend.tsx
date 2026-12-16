import { IconChevronDown, type Icon } from '@tabler/icons-react';
import { type ReactNode, useId, useState } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Collapse } from '#/shared/design-system/collapse.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import classes from './canvas-legend.module.css';

export function CanvasLegend({
  title,
  icon: TitleIcon,
  label,
  foldsToIcon = false,
  className,
  onOpenChange,
  children,
}: {
  title: string;
  icon: Icon;
  label?: string;
  foldsToIcon?: boolean;
  className?: string;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const body = useId();
  const iconAlone = foldsToIcon && !open;
  return (
    <Box
      component="section"
      aria-label={label ?? title}
      className={`nowheel nopan ${classes.legend} ${className ?? ''}`}
      data-folds-to-icon={foldsToIcon || undefined}
      data-icon-alone={iconAlone || undefined}
    >
      <Tooltip
        label={title}
        disabled={!iconAlone}
        openDelay={300}
        position="right"
      >
        <UnstyledButton
          className={classes.head}
          aria-label={iconAlone ? title : undefined}
          aria-expanded={open}
          aria-controls={body}
          onClick={() => {
            setOpen(!open);
            onOpenChange?.(!open);
          }}
        >
          <TitleIcon size={16} stroke={1.6} aria-hidden />
          {!iconAlone && (
            <>
              <Text
                component="span"
                fz="xs"
                fw={600}
                flex={1}
                className={classes.title}
              >
                {title}
              </Text>
              <IconChevronDown
                size={14}
                stroke={1.6}
                aria-hidden
                className={classes.chevron}
                data-open={open || undefined}
              />
            </>
          )}
        </UnstyledButton>
      </Tooltip>
      <Collapse id={body} expanded={open} keepMountedMode="display-none">
        <Box className={classes.body}>{children}</Box>
      </Collapse>
    </Box>
  );
}
