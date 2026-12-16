import type { ReactNode } from 'react';
import type { OutlineChange } from './model-outline.ts';
import classes from './model-tree.module.css';

const CROSS = 'M3.5 1.5h2v2h2v2h-2v2h-2v-2h-2v-2h2z';
const THIN_CROSS =
  'M3.75 1.5h1.5v2.25h2.25v1.5h-2.25v2.25h-1.5v-2.25h-2.25v-1.5h2.25z';

const SHAPES: Record<Exclude<OutlineChange, 'unchanged'>, ReactNode> = {
  added: <path d={CROSS} />,
  modified: <circle cx="4.5" cy="4.5" r="2.5" />,
  removed: (
    <path
      d={THIN_CROSS}
      transform="translate(4.5 4.5) rotate(45) scale(1.1) translate(-4.5 -4.5)"
      vectorEffect="non-scaling-stroke"
    />
  ),
};

export function ChangeMark({
  change,
  color,
  children,
}: {
  change: OutlineChange;
  color: string | undefined;
  children: ReactNode;
}) {
  return (
    <span className={classes.changeMark}>
      {children}
      {change !== 'unchanged' && (
        <svg
          className={classes.changeMarkShape}
          viewBox="0 0 9 9"
          width={9}
          height={9}
          style={{ color }}
          aria-hidden
        >
          {SHAPES[change]}
        </svg>
      )}
    </span>
  );
}
