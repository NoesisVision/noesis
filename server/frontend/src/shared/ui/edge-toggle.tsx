import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Box } from '#/shared/design-system/box.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import classes from './edge-toggle.module.css';

export function EdgeToggle({
  expanded,
  label,
  controls,
  narrow = false,
  onToggle,
}: {
  expanded: boolean;
  label: string;
  controls?: string;
  narrow?: boolean;
  onToggle: () => void;
}) {
  const Icon = expanded ? IconChevronLeft : IconChevronRight;
  return (
    <Box className={classes.edge} data-narrow={narrow || undefined}>
      <Tooltip label={label} position="right">
        <UnstyledButton
          className={classes.toggle}
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={controls}
          onClick={onToggle}
        >
          <Icon size={12} stroke={2} aria-hidden />
        </UnstyledButton>
      </Tooltip>
    </Box>
  );
}
