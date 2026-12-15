import { IconChartDots3 } from '@tabler/icons-react';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import classes from './model-tree.module.css';

export function DiagramMark() {
  return (
    <span className={classes.mark}>
      <IconChartDots3 size={14} stroke={1.6} aria-hidden />
      <VisuallyHidden>has a diagram</VisuallyHidden>
    </span>
  );
}
