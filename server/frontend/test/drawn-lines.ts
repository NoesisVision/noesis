import type { ExplorationGraph } from '../src/features/system-model/system-model-exploration';
import type { PlacedElement } from '../src/features/system-model/ui/exploration/layout-exploration';

/*
 * How the lines of a placed exploration run, as the diagram draws them: a
 * relation that leaves a frame is drawn as one line between the two
 * elements of the container its ends share — the frames, or a card and a
 * frame, they are drawn in — however many relations it stands for; one
 * between two elements of one container runs card to card. Each line is
 * read straight, from the middle of one end to the middle of the other.
 */

export interface LinesRead {
  /** Lines between two frames, or a card and a frame, that run through a third element of their container. */
  bundlesThrough: number;
  /** The same, each counted for as many relations as it stands for. */
  bundlesThroughWeighted: number;
  /** Lines from card to card in one container that run through another element there. */
  cardsThrough: number;
  /** Pairs of lines in one container that cross each other. */
  crossings: number;
  bundles: number;
  cardLines: number;
  /** Each line through an element: its ends, and what it runs through. */
  through: string[];
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Line {
  container: string | null;
  one: string;
  other: string;
  bundle: boolean;
  weight: number;
}

export function linesRead(
  graph: ExplorationGraph,
  placed: readonly PlacedElement[],
): LinesRead {
  const rects = onCanvas(placed);
  const kids = new Map<string | null, string[]>();
  for (const { id, parent } of graph.elements)
    kids.set(parent, [...(kids.get(parent) ?? []), id]);
  const lines = linesOf(graph);
  const read: LinesRead = {
    bundlesThrough: 0,
    bundlesThroughWeighted: 0,
    cardsThrough: 0,
    crossings: 0,
    bundles: 0,
    cardLines: 0,
    through: [],
  };
  for (const line of lines) {
    const from = rects.get(line.one);
    const to = rects.get(line.other);
    if (from === undefined || to === undefined) continue;
    if (line.bundle) read.bundles++;
    else read.cardLines++;
    for (const id of kids.get(line.container) ?? []) {
      const rect = rects.get(id);
      if (id === line.one || id === line.other || rect === undefined) continue;
      if (!runsThrough(middleOf(from), middleOf(to), rect)) continue;
      read.through.push(
        `${line.one} - ${line.other} (${line.weight}) through ${id}`,
      );
      if (line.bundle) {
        read.bundlesThrough++;
        read.bundlesThroughWeighted += line.weight;
      } else read.cardsThrough++;
    }
  }
  for (let at = 0; at < lines.length; at++)
    for (let next = at + 1; next < lines.length; next++) {
      const [a, b] = [lines[at]!, lines[next]!];
      if (a.container !== b.container) continue;
      const ends = new Set([a.one, a.other, b.one, b.other]);
      if (ends.size < 4) continue;
      const [p, q, r, s] = [a.one, a.other, b.one, b.other].map((id) =>
        middleOf(rects.get(id)!),
      );
      if (cross(p!, q!, r!, s!)) read.crossings++;
    }
  return read;
}

/** Each line drawn once: by the two elements of one container it joins, and whether it is a bundle. */
function linesOf(graph: ExplorationGraph): Line[] {
  const parentOf = new Map(
    graph.elements.map(({ id, parent }) => [id, parent]),
  );
  const wayTo = (id: string) => {
    const way = [id];
    for (let at = parentOf.get(id) ?? null; at !== null;) {
      way.unshift(at);
      at = parentOf.get(at) ?? null;
    }
    return way;
  };
  const lines = new Map<string, Line>();
  for (const { source, target } of graph.relations) {
    if (!parentOf.has(source) || !parentOf.has(target)) continue;
    const from = wayTo(source);
    const to = wayTo(target);
    let at = 0;
    while (at < from.length && at < to.length && from[at] === to[at]) at++;
    const [one, other] = [from[at], to[at]];
    if (one === undefined || other === undefined) continue;
    const bundle = one !== source || other !== target;
    const key = `${[one, other].toSorted((a, b) => a.localeCompare(b)).join(' ')} ${bundle}`;
    const line = lines.get(key);
    if (line !== undefined) line.weight++;
    else
      lines.set(key, {
        container: at === 0 ? null : from[at - 1]!,
        one,
        other,
        bundle,
        weight: 1,
      });
  }
  return [...lines.values()];
}

function onCanvas(placed: readonly PlacedElement[]): Map<string, Rect> {
  const rects = new Map<string, Rect>();
  for (const { element, x, y, width, height } of placed) {
    const round =
      element.parent === null ? undefined : rects.get(element.parent);
    const left = x + (round?.left ?? 0);
    const top = y + (round?.top ?? 0);
    rects.set(element.id, {
      left,
      top,
      right: left + width,
      bottom: top + height,
    });
  }
  return rects;
}

interface Point {
  x: number;
  y: number;
}

const middleOf = ({ left, top, right, bottom }: Rect): Point => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
});

/** Whether the segment from a to b passes through the rectangle's inside. */
function runsThrough(a: Point, b: Point, rect: Rect): boolean {
  let enter = 0;
  let leave = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [step, room] of [
    [-dx, a.x - rect.left],
    [dx, rect.right - a.x],
    [-dy, a.y - rect.top],
    [dy, rect.bottom - a.y],
  ] as const) {
    if (step === 0) {
      if (room <= 0) return false;
      continue;
    }
    const reach = room / step;
    if (step < 0) enter = Math.max(enter, reach);
    else leave = Math.min(leave, reach);
    if (enter >= leave) return false;
  }
  return true;
}

const sideOf = (a: Point, b: Point, p: Point) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

const cross = (a: Point, b: Point, c: Point, d: Point) =>
  sideOf(a, b, c) * sideOf(a, b, d) < 0 &&
  sideOf(c, d, a) * sideOf(c, d, b) < 0;
