import {
  type DrawnElement,
  type ExplorationGraph,
  inPlacingOrder,
} from '../../system-model-exploration.ts';
import { type SearchLimit, sideBySide } from './layout-by-relations.ts';
import {
  type Box,
  childrenOf,
  type Placement,
  placedIn,
  type Round,
  type SetOut,
  setOutInSquare,
} from './layout-exploration.ts';

interface Line {
  from: number;
  to: number;
  weight: number;
}

interface At {
  x: number;
  y: number;
}

const NO_KIDS: readonly DrawnElement[] = [];

const ON_THE_SPOT: SearchLimit = { ms: 300, tries: Infinity };
export const OFF_THREAD: SearchLimit = { ms: 2000, tries: Infinity };
const TELL_EVERY_MS = 50;

export function layoutByLines(
  graph: ExplorationGraph,
  within: string | null = null,
  limit: SearchLimit = ON_THE_SPOT,
  onSpent?: (share: number) => void,
): Placement {
  const start = performance.now();
  let told = start;
  let tries = 0;
  const outOfTime = () => {
    if (++tries > limit.tries) return true;
    const now = performance.now();
    if (onSpent !== undefined && now - told >= TELL_EVERY_MS) {
      told = now;
      onSpent(Math.min(1, (now - start) / limit.ms));
    }
    return now - start > limit.ms;
  };
  const ordered = new Map(
    [...childrenOf(graph)].map(([parent, kids]) => [
      parent,
      inPlacingOrder(kids),
    ]),
  );
  const lines = linesOf(graph);
  return placedIn(
    graph,
    (parent) => ordered.get(parent) ?? NO_KIDS,
    within,
    undefined,
    (parent, kids, boxes, round) => {
      const own = lines.get(parent);
      if (own === undefined) return setOutInSquare(boxes, round);
      const index = new Map(kids.map(({ id }, at) => [id, at]));
      return untangled(
        kids,
        boxes,
        own.map(({ from, to, weight }) => ({
          from: index.get(from)!,
          to: index.get(to)!,
          weight,
        })),
        round,
        outOfTime,
      );
    },
  );
}

function linesOf(graph: ExplorationGraph) {
  const parentOf = new Map(
    graph.elements.map(({ id, parent }) => [id, parent]),
  );
  const wayTo = (id: string): string[] => {
    const way = [id];
    for (let at = parentOf.get(id) ?? null; at !== null;) {
      way.push(at);
      at = parentOf.get(at) ?? null;
    }
    return way.reverse();
  };
  const pairs = new Map<
    string,
    {
      container: string | null;
      one: string;
      other: string;
      forth: number;
      back: number;
    }
  >();
  for (const { source, target } of graph.relations) {
    if (!parentOf.has(source) || !parentOf.has(target)) continue;
    const from = wayTo(source);
    const to = wayTo(target);
    let at = 0;
    while (at < from.length && at < to.length && from[at] === to[at]) at++;
    const [start, end] = [from[at], to[at]];
    if (start === undefined || end === undefined) continue;
    const [one, other] = start < end ? [start, end] : [end, start];
    const key = `${one} ${other}`;
    const pair = pairs.get(key) ?? {
      container: at === 0 ? null : from[at - 1]!,
      one,
      other,
      forth: 0,
      back: 0,
    };
    if (one === start) pair.forth++;
    else pair.back++;
    pairs.set(key, pair);
  }
  const lines = new Map<
    string | null,
    { from: string; to: string; weight: number }[]
  >();
  for (const { container, one, other, forth, back } of pairs.values()) {
    const [from, to] = forth >= back ? [one, other] : [other, one];
    const line = { from, to, weight: forth + back };
    const own = lines.get(container);
    if (own === undefined) lines.set(container, [line]);
    else own.push(line);
  }
  return lines;
}

const PASSES = 3;

const THROUGH = 1e7;

function untangled(
  kids: readonly DrawnElement[],
  boxes: readonly Box[],
  lines: readonly Line[],
  round: Round,
  outOfTime: () => boolean,
): SetOut {
  const order = treeOrderOf(kids, lines);
  const inOrder = (spots: readonly At[]) => {
    const at: At[] = [];
    order.forEach((kid, each) => (at[kid] = spots[each]!));
    return at;
  };
  const setOut = (): SetOut => {
    const rows = setOutInSquare(
      order.map((at) => boxes[at]!),
      round,
      (spots) => throughOf(inOrder(spots), boxes, lines),
    );
    return { at: inOrder(rows.at), width: rows.width, height: rows.height };
  };
  const weightOf = (tried: SetOut) =>
    throughOf(tried.at, boxes, lines) * THROUGH +
    Math.max(round.least, tried.width + round.across) +
    tried.height;
  let best = setOut();
  let least = weightOf(best);
  let stopped = false;
  const kept = () => {
    stopped ||= outOfTime();
    if (stopped) return false;
    const tried = setOut();
    const weight = weightOf(tried);
    if (weight >= least) return false;
    [best, least] = [tried, weight];
    return true;
  };
  for (let pass = 0, better = true; better && pass < PASSES; pass++) {
    better = false;
    for (
      let one = 0;
      one < order.length - 1 && least >= THROUGH && !stopped;
      one++
    )
      for (let other = one + 1; other < order.length && !stopped; other++) {
        [order[one], order[other]] = [order[other]!, order[one]!];
        if (kept()) better = true;
        else [order[one], order[other]] = [order[other]!, order[one]!];
      }
    for (let one = 0; one < order.length && least >= THROUGH && !stopped; one++)
      for (let other = 0; other < order.length && !stopped; other++) {
        if (other === one) continue;
        const [kid] = order.splice(one, 1);
        order.splice(other, 0, kid!);
        if (kept()) better = true;
        else {
          order.splice(other, 1);
          order.splice(one, 0, kid!);
        }
      }
  }
  return best;
}

function treeOrderOf(
  kids: readonly DrawnElement[],
  lines: readonly Line[],
): number[] {
  const index = new Map(kids.map(({ id }, at) => [id, at]));
  const joins = new Map<string, number>();
  for (const { from, to, weight } of lines) {
    joins.set(`${kids[from]!.id} ${kids[to]!.id}`, weight);
    joins.set(`${kids[to]!.id} ${kids[from]!.id}`, weight);
  }
  const depth = depthsOf(kids.length, lines);
  return sideBySide(kids, (one, other) => joins.get(`${one} ${other}`) ?? 0)
    .map(({ id }) => index.get(id)!)
    .toSorted((a, b) => depth[a]! - depth[b]!);
}

function depthsOf(count: number, lines: readonly Line[]): number[] {
  const out: number[][] = Array.from({ length: count }, () => []);
  for (const { from, to } of lines) out[from]!.push(to);
  const ends = new Set(lines.map(({ to }) => to));
  const below: number[][] = Array.from({ length: count }, () => []);
  const led = new Set<number>();
  const walking = new Set<number>();
  const walked = new Set<number>();
  const finished: number[] = [];
  const walk = (kid: number) => {
    walking.add(kid);
    for (const next of out[kid]!) {
      const [upper, lower] = walking.has(next) ? [next, kid] : [kid, next];
      below[upper]!.push(lower);
      led.add(lower);
      if (!walking.has(next) && !walked.has(next)) walk(next);
    }
    walking.delete(kid);
    walked.add(kid);
    finished.push(kid);
  };
  const kids = Array.from({ length: count }, (_, at) => at);
  for (const kid of kids.toSorted(
    (a, b) => Number(ends.has(a)) - Number(ends.has(b)),
  ))
    if (!walked.has(kid)) walk(kid);
  const depth = kids.map(() => 0);
  for (const kid of finished.toReversed())
    for (const next of below[kid]!)
      depth[next] = Math.max(depth[next]!, depth[kid]! + 1);
  for (const kid of kids) {
    if (below[kid]!.length === 0) {
      if (!led.has(kid)) depth[kid] = count;
    } else if (!led.has(kid))
      depth[kid] = Math.min(...below[kid]!.map((next) => depth[next]!)) - 1;
  }
  return depth;
}

function throughOf(
  at: readonly At[],
  boxes: readonly Box[],
  lines: readonly Line[],
) {
  let through = 0;
  for (const { from, to, weight } of lines) {
    const a = middleOf(at[from]!, boxes[from]!);
    const b = middleOf(at[to]!, boxes[to]!);
    for (let kid = 0; kid < boxes.length; kid++)
      if (
        kid !== from &&
        kid !== to &&
        runsThrough(a, b, at[kid]!, boxes[kid]!)
      )
        through += weight;
  }
  return through;
}

const middleOf = ({ x, y }: At, { width, height }: Box): At => ({
  x: x + width / 2,
  y: y + height / 2,
});

function runsThrough(a: At, b: At, { x, y }: At, { width, height }: Box) {
  const right = x + width;
  const bottom = y + height;
  if (
    (a.x <= x && b.x <= x) ||
    (a.x >= right && b.x >= right) ||
    (a.y <= y && b.y <= y) ||
    (a.y >= bottom && b.y >= bottom)
  )
    return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let enter = 0;
  let leave = 1;
  if (dx !== 0) {
    const one = (x - a.x) / dx;
    const other = (right - a.x) / dx;
    enter = Math.max(enter, Math.min(one, other));
    leave = Math.min(leave, Math.max(one, other));
  }
  if (dy !== 0) {
    const one = (y - a.y) / dy;
    const other = (bottom - a.y) / dy;
    enter = Math.max(enter, Math.min(one, other));
    leave = Math.min(leave, Math.max(one, other));
  }
  return enter < leave;
}
