import { IconChevronRight } from '@tabler/icons-react';
import type { MouseEvent } from 'react';
import classes from './tree.module.css';

export function Chevron({
  opens,
  expanded,
  onToggle,
}: {
  opens: boolean;
  expanded: boolean;
  onToggle: (event: MouseEvent<HTMLSpanElement>) => void;
}) {
  return (
    <span
      className={classes.chevron}
      data-opens={opens || undefined}
      data-expanded={expanded || undefined}
      onClick={opens ? onToggle : undefined}
      aria-hidden
    >
      {opens && <IconChevronRight size={13} stroke={2.2} />}
    </span>
  );
}
