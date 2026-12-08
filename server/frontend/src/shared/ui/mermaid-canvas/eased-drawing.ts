import { useEffect, useRef, useState } from 'react';
import type { Point, Rect } from '#/shared/ui/diagram-canvas/geometry.ts';
import type { DiagramGraph } from './mermaid-graph.ts';
import type { DiagramLayout, PlacedLine } from './mermaid-layout.ts';

/*
 * A diagram drawn anew moves to its new drawing rather than jumping: each
 * box and line found in both, by its id, goes from where it was to where it
 * is now; what is new fades in where it is, and what is gone fades out
 * where it was. Eased in and out, in EASE_MS. A reader who asks for less
 * motion sees the new drawing at once.
 */

export interface Drawing {
  graph: DiagramGraph;
  layout: DiagramLayout;
  /** How far each box, frame or line has faded in; one for any not here. */
  fades: ReadonlyMap<string, number>;
}

export const EASE_MS = 400;

const NO_FADES: ReadonlyMap<string, number> = new Map();

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

const between = (a: number, b: number, t: number) => a + (b - a) * t;

const pointBetween = (a: Point, b: Point, t: number): Point => ({
  x: between(a.x, b.x, t),
  y: between(a.y, b.y, t),
});

const rectBetween = <R extends Rect>(a: R, b: R, t: number): R => ({
  ...b,
  x: between(a.x, b.x, t),
  y: between(a.y, b.y, t),
  width: between(a.width, b.width, t),
  height: between(a.height, b.height, t),
});

const labelBetween = (a: Rect | null, b: Rect | null, t: number) =>
  a === null || b === null ? b : rectBetween(a, b, t);

const lineBetween = (a: PlacedLine, b: PlacedLine, t: number): PlacedLine =>
  a.points.length !== b.points.length
    ? b
    : {
        ...b,
        points: b.points.map((point, at) =>
          pointBetween(a.points[at]!, point, t),
        ),
        label: labelBetween(a.label, b.label, t),
        sourceLabel: labelBetween(a.sourceLabel, b.sourceLabel, t),
        targetLabel: labelBetween(a.targetLabel, b.targetLabel, t),
      };

/** Each of `to`'s, and those of `from`'s it no longer has, by id. */
const union = <T extends { id: string }>(from: T[], to: T[]): T[] => {
  const kept = new Set(to.map(({ id }) => id));
  return [...to, ...from.filter(({ id }) => !kept.has(id))];
};

/** The drawing `t` of the way from one to the other, `t` already eased. */
export function drawingBetween(from: Drawing, to: Drawing, t: number): Drawing {
  const fades = new Map<string, number>();
  const fadeOf = (id: string, inFrom: boolean, inTo: boolean) => {
    const was = inFrom ? (from.fades.get(id) ?? 1) : 0;
    const now = inTo ? (to.fades.get(id) ?? 1) : 0;
    const fade = between(was, now, t);
    if (fade < 1) fades.set(id, fade);
  };
  const rects = new Map<string, Rect & { depth: number }>();
  for (const id of new Set([
    ...from.layout.rects.keys(),
    ...to.layout.rects.keys(),
  ])) {
    const a = from.layout.rects.get(id);
    const b = to.layout.rects.get(id);
    const rect =
      a !== undefined && b !== undefined ? rectBetween(a, b, t) : (b ?? a)!;
    rects.set(id, rect);
    fadeOf(id, a !== undefined, b !== undefined);
  }
  const placedFrom = new Map(from.layout.lines.map((line) => [line.id, line]));
  const placedTo = new Map(to.layout.lines.map((line) => [line.id, line]));
  const lines = union(from.layout.lines, to.layout.lines).map((line) => {
    const a = placedFrom.get(line.id);
    const b = placedTo.get(line.id);
    fadeOf(line.id, a !== undefined, b !== undefined);
    return a !== undefined && b !== undefined ? lineBetween(a, b, t) : line;
  });
  return {
    graph: {
      ...to.graph,
      boxes: union(from.graph.boxes, to.graph.boxes),
      frames: union(from.graph.frames, to.graph.frames),
      lines: union(from.graph.lines, to.graph.lines),
    },
    layout: {
      width: between(from.layout.width, to.layout.width, t),
      height: between(from.layout.height, to.layout.height, t),
      rects,
      lines,
    },
    fades,
  };
}

/** The drawing as it is shown: on its way to a new one, when asked to ease. */
export function useEasedDrawing(
  graph: DiagramGraph,
  layout: DiagramLayout,
  eases: boolean,
): Drawing {
  const [shown, setShown] = useState<Drawing>({
    graph,
    layout,
    fades: NO_FADES,
  });
  // What is on the screen this moment, half way or not: where a move starts.
  const now = useRef(shown);
  useEffect(() => {
    const to: Drawing = { graph, layout, fades: NO_FADES };
    const from = now.current;
    const still =
      !eases ||
      from.graph === graph ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      now.current = to;
      setShown(to);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, (time - start) / EASE_MS);
      const drawn = t < 1 ? drawingBetween(from, to, ease(t)) : to;
      now.current = drawn;
      setShown(drawn);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [graph, layout, eases]);
  return shown;
}
