import {
  type DrawnElement,
  type ExplorationGraph,
  inPlacingOrder,
} from '../../system-model-exploration.ts';
import {
  childrenOf,
  paddingOf,
  type PlacedElement,
  type Placement,
  placedIn,
  staysAt,
  type Stood,
} from './layout-exploration.ts';

export interface Tangle {
  through: number;
  crossings: number;
  length: number;
}

const THROUGH = 10;
const CROSSING = 6;
const LENGTH = 1 / 1000;
const MOVED = 1.5;

const weighOf = ({ through, crossings, length }: Tangle) =>
  through * THROUGH + crossings * CROSSING + length * LENGTH;

const sideOf = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number,
) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);

function tangleReaderOf(graph: ExplorationGraph) {
  const count = graph.elements.length;
  const index = new Map(graph.elements.map(({ id }, at) => [id, at]));
  const parentOf = graph.elements.map(({ parent }) =>
    parent === null ? -1 : (index.get(parent) ?? -1),
  );
  const isRound = (outer: number, inner: number) => {
    for (let at = parentOf[inner]!; at >= 0; at = parentOf[at]!)
      if (at === outer) return true;
    return false;
  };

  const pairs = new Set<string>();
  const edges: (readonly [number, number])[] = [];
  for (const { source, target } of graph.relations) {
    const from = index.get(source);
    const to = index.get(target);
    if (from === undefined || to === undefined || from === to) continue;
    const pair = from < to ? `${from}-${to}` : `${to}-${from}`;
    if (pairs.has(pair)) continue;
    pairs.add(pair);
    edges.push([from, to]);
  }
  const inTheWay = edges.map(([from, to]) => {
    const others: number[] = [];
    for (let at = 0; at < count; at++)
      if (
        at !== from &&
        at !== to &&
        !isRound(at, from) &&
        !isRound(at, to) &&
        !isRound(from, at) &&
        !isRound(to, at)
      )
        others.push(at);
    return others;
  });

  const left = new Float64Array(count);
  const top = new Float64Array(count);
  const right = new Float64Array(count);
  const bottom = new Float64Array(count);

  const runsThrough = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    at: number,
  ) => {
    let enter = 0;
    let leave = 1;
    const dx = bx - ax;
    const dy = by - ay;
    const cuts: (readonly [number, number])[] = [
      [-dx, ax - left[at]!],
      [dx, right[at]! - ax],
      [-dy, ay - top[at]!],
      [dy, bottom[at]! - ay],
    ];
    for (const [step, room] of cuts) {
      if (step === 0) {
        if (room < 0) return false;
        continue;
      }
      const reach = room / step;
      if (step < 0) enter = Math.max(enter, reach);
      else leave = Math.min(leave, reach);
      if (enter >= leave) return false;
    }
    return true;
  };

  return {
    joined: edges.length > 0,
    read(placed: readonly PlacedElement[]): Tangle {
      for (const { element, x, y, width, height } of placed) {
        const at = index.get(element.id);
        if (at === undefined) continue;
        const round = parentOf[at]!;
        left[at] = x + (round < 0 ? 0 : left[round]!);
        top[at] = y + (round < 0 ? 0 : top[round]!);
        right[at] = left[at]! + width;
        bottom[at] = top[at]! + height;
      }
      const midX = (at: number) => (left[at]! + right[at]!) / 2;
      const midY = (at: number) => (top[at]! + bottom[at]!) / 2;
      let through = 0;
      let crossings = 0;
      let length = 0;
      for (let one = 0; one < edges.length; one++) {
        const [from, to] = edges[one]!;
        const ax = midX(from);
        const ay = midY(from);
        const bx = midX(to);
        const by = midY(to);
        length += Math.hypot(bx - ax, by - ay);
        for (const at of inTheWay[one]!)
          if (runsThrough(ax, ay, bx, by, at)) through++;
        for (let other = one + 1; other < edges.length; other++) {
          const [start, end] = edges[other]!;
          if (start === from || start === to || end === from || end === to)
            continue;
          const cx = midX(start);
          const cy = midY(start);
          const dx = midX(end);
          const dy = midY(end);
          if (
            sideOf(ax, ay, bx, by, cx, cy) * sideOf(ax, ay, bx, by, dx, dy) <
              0 &&
            sideOf(cx, cy, dx, dy, ax, ay) * sideOf(cx, cy, dx, dy, bx, by) < 0
          )
            crossings++;
        }
      }
      return { through, crossings, length };
    },
  };
}

export const tangleOf = (
  graph: ExplorationGraph,
  placed: readonly PlacedElement[],
): Tangle => tangleReaderOf(graph).read(placed);

function joinsOf(graph: ExplorationGraph) {
  const parentOf = new Map(
    graph.elements.map(({ id, parent }) => [id, parent]),
  );
  const wayTo = (id: string): string[] => {
    const way = [id];
    for (let at = parentOf.get(id) ?? null; at !== null;)
      [way[way.length], at] = [at, parentOf.get(at) ?? null];
    return way.reverse();
  };
  const joins = new Map<string, number>();
  for (const { source, target } of graph.relations) {
    if (!parentOf.has(source) || !parentOf.has(target)) continue;
    const from = wayTo(source);
    const to = wayTo(target);
    let at = 0;
    while (at < from.length && at < to.length && from[at] === to[at]) at++;
    const [one, other] = [from[at], to[at]];
    if (one === undefined || other === undefined) continue;
    const pair = one < other ? `${one} ${other}` : `${other} ${one}`;
    joins.set(pair, (joins.get(pair) ?? 0) + 1);
  }
  return (one: string, other: string) =>
    joins.get(one < other ? `${one} ${other}` : `${other} ${one}`) ?? 0;
}

export function sideBySide(
  kids: readonly DrawnElement[],
  joins: (one: string, other: string) => number,
): DrawnElement[] {
  const waiting = inPlacingOrder(kids);
  const inAll = new Map(
    waiting.map(({ id }) => [
      id,
      waiting.reduce((all, other) => all + joins(id, other.id), 0),
    ]),
  );
  const out: DrawnElement[] = [];
  while (waiting.length > 0) {
    let pick = 0;
    let most = -1;
    let mostInAll = -1;
    waiting.forEach(({ id }, at) => {
      const toThose = out.reduce((all, other) => all + joins(id, other.id), 0);
      const all = inAll.get(id) ?? 0;
      if (toThose > most || (toThose === most && all > mostInAll))
        [pick, most, mostInAll] = [at, toThose, all];
    });
    out.push(...waiting.splice(pick, 1));
  }
  return out;
}

const AS_PLACED = 0.5;
const BY_HAND = 28;

function asTheyStood(
  kids: readonly DrawnElement[],
  stood: Stood,
  level: number,
): DrawnElement[] | null {
  const there = kids
    .flatMap((kid) => {
      const at = stood.get(kid.id);
      return at === undefined ? [] : [{ kid, ...at }];
    })
    .toSorted((a, b) => a.y - b.y || a.x - b.x);
  if (there.length === 0) return null;
  const rows: (typeof there)[] = [];
  for (const each of there) {
    const row = rows.at(-1);
    if (row !== undefined && each.y - row[0]!.y <= level) row.push(each);
    else rows.push([each]);
  }
  return [
    ...rows.flatMap((row) =>
      row.toSorted((a, b) => a.x - b.x).map(({ kid }) => kid),
    ),
    ...inPlacingOrder(kids.filter(({ id }) => !stood.has(id))),
  ];
}

export interface SearchLimit {
  ms: number;
  tries: number;
}
const THOROUGH: SearchLimit = { ms: 1200, tries: 20000 };
export const QUICK: SearchLimit = { ms: 300, tries: 20000 };

const NO_KIDS: readonly DrawnElement[] = [];

function insideOf(graph: ExplorationGraph, frame: string): ExplorationGraph {
  const inside = new Set<string>();
  const kids = childrenOf(graph);
  const gather = (parent: string) => {
    for (const { id } of kids.get(parent) ?? NO_KIDS) {
      inside.add(id);
      gather(id);
    }
  };
  gather(frame);
  return {
    ...graph,
    elements: graph.elements.filter(({ id }) => inside.has(id)),
    relations: graph.relations.filter(
      ({ source, target }) => inside.has(source) && inside.has(target),
    ),
  };
}

export function layoutByRelations(
  graph: ExplorationGraph,
  within: string | null = null,
  limit: SearchLimit = THOROUGH,
  stood?: Stood,
): Placement {
  const read = within === null ? graph : insideOf(graph, within);
  const joins = joinsOf(read);
  const orderBy = (level: number) =>
    new Map(
      [...childrenOf(read)].map(([parent, kids]) => [
        parent,
        (stood === undefined ? null : asTheyStood(kids, stood, level)) ??
          sideBySide(kids, joins),
      ]),
    );
  let order = orderBy(AS_PLACED);
  const kidsOf = (parent: string | null) => order.get(parent) ?? NO_KIDS;
  const reader = tangleReaderOf(read);

  const frame =
    within === null
      ? undefined
      : graph.elements.find(({ id }) => id === within);
  const room = frame === undefined ? null : paddingOf(frame, graph);
  const movedIn = (placed: readonly PlacedElement[]) => {
    if (stood === undefined) return 0;
    let moved = 0;
    for (const { element, x, y } of placed) {
      const own = room !== null && element.parent === within;
      if (
        !staysAt(
          stood,
          element.id,
          x + (own ? room.left : 0),
          y + (own ? room.top : 0),
        )
      )
        moved++;
    }
    return moved;
  };
  const weigh = (placed: readonly PlacedElement[]) =>
    weighOf(reader.read(placed)) + movedIn(placed) * MOVED;

  if (stood !== undefined) {
    const strictly = movedIn(placedIn(graph, kidsOf, within, stood).elements);
    const placedOrder = order;
    order = orderBy(BY_HAND);
    if (movedIn(placedIn(graph, kidsOf, within, stood).elements) >= strictly)
      order = placedOrder;
  }

  const until = performance.now() + limit.ms;
  let tries = 0;
  const outOfTime = () => ++tries > limit.tries || performance.now() > until;

  if (stood !== undefined)
    for (const kids of order.values()) {
      const fresh = kids.filter(({ id }) => !stood.has(id));
      if (fresh.length === kids.length) continue;
      for (const one of fresh) {
        kids.splice(kids.indexOf(one), 1);
        let lightest = Infinity;
        let place = kids.length;
        for (let at = kids.length; at >= 0 && !outOfTime(); at--) {
          kids.splice(at, 0, one);
          const weight = weigh(placedIn(graph, kidsOf, within, stood).elements);
          if (weight < lightest - 1e-9) [lightest, place] = [weight, at];
          kids.splice(at, 1);
        }
        kids.splice(place, 0, one);
      }
    }

  let best = placedIn(graph, kidsOf, within, stood);
  if (!reader.joined) return best;
  let least = weigh(best.elements);
  for (let better = true; better;) {
    better = false;
    for (const kids of order.values())
      for (let one = 0; one < kids.length - 1; one++)
        for (let other = one + 1; other < kids.length; other++) {
          if (outOfTime()) return best;
          [kids[one], kids[other]] = [kids[other]!, kids[one]!];
          const placed = placedIn(graph, kidsOf, within, stood);
          const weight = weigh(placed.elements);
          if (weight < least - 1e-9) {
            best = placed;
            least = weight;
            better = true;
          } else [kids[one], kids[other]] = [kids[other]!, kids[one]!];
        }
  }
  return best;
}
