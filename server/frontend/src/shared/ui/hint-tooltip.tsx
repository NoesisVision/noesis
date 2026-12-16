import type { ReactElement } from 'react';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import classes from './hint-tooltip.module.css';

export function HintTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  return (
    <Tooltip
      label={label}
      openDelay={300}
      classNames={{ tooltip: classes.hint }}
    >
      {children}
    </Tooltip>
  );
}
