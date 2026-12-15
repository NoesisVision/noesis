import type { CSSProperties } from 'react';
import { DIAGRAM_SHAPE } from '#/shared/design-system/theme.ts';
import { PASSED_VALUES } from '#/shared/model/building-block-kinds.ts';
import classes from './diagram-shapes.module.css';

export type CardShape = 'box' | 'pill' | 'bevel';

export const cardShapeClass = classes.card;

const BEVELLED: ReadonlySet<string> = new Set(PASSED_VALUES);

export function shapeOf(kind: string, pattern: string | null | undefined) {
  if (kind === 'behavior') return 'pill' as const;
  if (pattern != null && BEVELLED.has(pattern)) return 'bevel' as const;
  return 'box' as const;
}

export function BevelFace() {
  return <span className={classes.face} data-part="face" aria-hidden />;
}

export function BevelFrame({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const { bevel } = DIAGRAM_SHAPE;
  const [l, t, r, b] = [0.5, 0.5, width - 0.5, height - 0.5];
  const cut = bevel - 0.5 * Math.tan(Math.PI / 8);
  const points = [
    [l + cut, t],
    [r - cut, t],
    [r, t + cut],
    [r, b - cut],
    [r - cut, b],
    [l + cut, b],
    [l, b - cut],
    [l, t + cut],
  ]
    .map((point) => point.join(','))
    .join(' ');
  return (
    <svg
      className={classes.bevelFrame}
      data-part="bevel-frame"
      width={width}
      height={height}
      aria-hidden
    >
      <polygon points={points} />
    </svg>
  );
}

export function BevelRing({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const { bevel, ringOut } = DIAGRAM_SHAPE;
  const cut = bevel + ringOut * Math.tan(Math.PI / 8);
  const w = width + 2 * ringOut;
  const h = height + 2 * ringOut;
  const points = [
    [cut, 0],
    [w - cut, 0],
    [w, cut],
    [w, h - cut],
    [w - cut, h],
    [cut, h],
    [0, h - cut],
    [0, cut],
  ]
    .map((point) => point.join(','))
    .join(' ');
  return (
    <svg
      className={classes.bevelRing}
      data-part="bevel-ring"
      width={w}
      height={h}
      style={{ '--ring-out': ringOut } as CSSProperties}
      aria-hidden
    >
      <polygon points={points} />
    </svg>
  );
}
