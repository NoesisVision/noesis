import { IconPencil, IconUser } from '@tabler/icons-react';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { HintTooltip } from '#/shared/ui/hint-tooltip.tsx';
import classes from './hover-marks.module.css';

const WRITTEN_BY_HUMAN = 'Written by a human';

export function HoverMarks({
  editable = false,
  human = false,
}: {
  editable?: boolean;
  human?: boolean;
}) {
  if (!editable && !human) return null;
  return (
    <span className={classes.marks} data-count={editable && human ? 2 : 1}>
      {editable && <IconPencil size={13} stroke={1.8} aria-hidden />}
      {human && (
        <HintTooltip label={WRITTEN_BY_HUMAN}>
          <span className={classes.human}>
            <IconUser size={13} stroke={1.8} aria-hidden />
            <VisuallyHidden>{WRITTEN_BY_HUMAN}</VisuallyHidden>
          </span>
        </HintTooltip>
      )}
    </span>
  );
}
