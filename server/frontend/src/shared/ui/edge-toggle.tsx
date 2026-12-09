import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Box } from '#/shared/design-system/box.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import classes from './edge-toggle.module.css';

/**
 * The way to fold a side panel away and open it again: a tall tab astride
 * its right edge, faint until the pointer comes near. Every panel down the
 * side of a page or a canvas folds with it — the app's rail, a diagram's
 * list — and slides as it does (see the frontend skill). Its panel is
 * positioned, so the tab sits on its edge.
 */
export function EdgeToggle({
  expanded,
  label,
  controls,
  narrow = false,
  onToggle,
}: {
  expanded: boolean;
  /** What a press does, as the tooltip and the button's name say it. */
  label: string;
  /** The id of what it folds. */
  controls?: string;
  /** Shown on a narrow screen too, for a panel that stays beside its content there. */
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
