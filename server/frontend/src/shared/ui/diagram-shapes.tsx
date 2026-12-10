import type { CSSProperties } from 'react';
import { DIAGRAM_SHAPE } from '#/shared/design-system/theme.ts';
import { PASSED_VALUES } from '#/shared/model/building-block-kinds.ts';
import classes from './diagram-shapes.module.css';

/** The shape a diagram's card takes (diagram-shapes.module.css). */
export type CardShape = 'box' | 'pill' | 'bevel';

/** The class a diagram's card takes for its shape, with `data-shape` and `data-state`. */
export const cardShapeClass = classes.card;

/** The values the domain passes around, bevelled: a value object, a data transfer object and the messages. */
const BEVELLED: ReadonlySet<string> = new Set(PASSED_VALUES);

/**
 * The shape of an element's card, on any diagram: a behavior a pill, a
 * value object or a message bevelled, the rest a rounded box.
 */
export function shapeOf(kind: string, pattern: string | null | undefined) {
  if (kind === 'behavior') return 'pill' as const;
  if (pattern != null && BEVELLED.has(pattern)) return 'bevel' as const;
  return 'box' as const;
}

/** A bevelled card's face, drawn under its content: its first child. */
export function BevelFace() {
  return <span className={classes.face} data-part="face" aria-hidden />;
}

/**
 * A bevelled frame's face and edge, drawn under what it holds: a frame is
 * see-through, so its edge cannot be a layer behind its face as a card's
 * is — a polygon the frame's size, filled and stroked, keeps both to its
 * cut corners. Its colours are the frame's (`--shape-fill`, `--shape-edge`).
 */
export function BevelFrame({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const { bevel } = DIAGRAM_SHAPE;
  // On the half pixel, so a one-pixel edge falls on whole pixels.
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

/**
 * The dashed ring round a bevelled card related to the selection, along its
 * cut corners: the other cards' ring is an outline, which cannot follow a
 * cut corner, so this one is drawn — a polygon the card's size, a little out.
 */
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
