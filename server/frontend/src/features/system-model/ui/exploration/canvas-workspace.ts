import { byIdOf } from '#/shared/collections.ts';
import { type Point, type Rect } from '#/shared/ui/diagram-canvas/geometry.ts';
import type {
  DrawnElement,
  ExplorationGraph,
} from '../../system-model-exploration.ts';
import {
  cardSizeOf,
  frameLeastWidthOf,
  HEIGHT,
  paddingOf,
  type PlacedElement,
  SPACING,
} from './layout-exploration.ts';

const MARGIN = 16;

const PUSHES = 500;

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width + MARGIN &&
  b.x < a.x + a.width + MARGIN &&
  a.y < b.y + b.height + MARGIN &&
  b.y < a.y + a.height + MARGIN;

export const centreOf = (rect: Rect) => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

export const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

const same = (a: Rect, b: Rect) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export function workspaceOf(
  previous: readonly PlacedElement[],
  graph: ExplorationGraph,
  { asSized = false }: { asSized?: boolean } = {},
) {
  const before = new Map(previous.map((each) => [each.element.id, each]));
  const absolute = new Map<string, Rect>();
  const absoluteOf = (id: string): Rect | null => {
    const known = absolute.get(id);
    if (known !== undefined) return known;
    const placed = before.get(id);
    if (placed === undefined) return null;
    const parent =
      placed.element.parent === null ? null : absoluteOf(placed.element.parent);
    const rect = {
      x: placed.x + (parent?.x ?? 0),
      y: placed.y + (parent?.y ?? 0),
      width: placed.width,
      height: placed.height,
    };
    absolute.set(id, rect);
    return rect;
  };

  const byId = byIdOf(graph.elements);
  const children = new Map<string | null, DrawnElement[]>();
  for (const element of graph.elements)
    children.set(element.parent, [
      ...(children.get(element.parent) ?? []),
      element,
    ]);
  const kidsOf = (id: string | null) => children.get(id) ?? [];

  const rects = new Map<string, Rect>();
  const resized: { id: string; old: Rect }[] = [];
  const framed: string[] = [];
  for (const element of graph.elements) {
    const rect = absoluteOf(element.id);
    const was = before.get(element.id);
    if (rect === null || was === undefined) continue;
    const holds = kidsOf(element.id).length > 0;
    const next =
      !holds && (was.holds || asSized)
        ? { ...rect, ...cardSizeOf(element, graph) }
        : rect;
    rects.set(element.id, next);
    if (!same(next, rect)) resized.push({ id: element.id, old: rect });
    if (holds && !was.holds) framed.push(element.id);
  }

  const placedKids = (id: string | null) =>
    kidsOf(id).filter(({ id: kid }) => rects.has(kid));
  const descendantsOf = (id: string): string[] =>
    kidsOf(id).flatMap(({ id: kid }) => [kid, ...descendantsOf(kid)]);
  const ancestorsOf = (id: string): string[] => {
    const parent = byId.get(id)?.parent ?? null;
    return parent === null ? [] : [parent, ...ancestorsOf(parent)];
  };

  let pushes = 0;
  const move = (id: string, dx: number, dy: number) => {
    for (const each of [id, ...descendantsOf(id)]) {
      const rect = rects.get(each);
      if (rect !== undefined)
        rects.set(each, { ...rect, x: rect.x + dx, y: rect.y + dy });
    }
  };

  const shove = (id: string, kept: ReadonlySet<string>): boolean => {
    const self = rects.get(id);
    if (self === undefined) return true;
    const parent = byId.get(id)?.parent ?? null;
    for (const { id: other } of placedKids(parent)) {
      if (other === id || kept.has(other)) continue;
      const rect = rects.get(other);
      if (rect === undefined || !overlaps(self, rect)) continue;
      if (++pushes > PUSHES) return false;
      const from = centreOf(self);
      const to = centreOf(rect);
      const [dx, dy] =
        Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
          ? [
              to.x >= from.x
                ? self.x + self.width + SPACING - rect.x
                : self.x - SPACING - (rect.x + rect.width),
              0,
            ]
          : [
              0,
              to.y >= from.y
                ? self.y + self.height + SPACING - rect.y
                : self.y - SPACING - (rect.y + rect.height),
            ];
      move(other, dx, dy);
      if (!shove(other, kept)) return false;
    }
    return true;
  };

  const pushAround = (id: string, old: Rect): boolean => {
    const grown = rects.get(id);
    if (grown === undefined) return true;
    const parent = byId.get(id)?.parent ?? null;
    for (const { id: other } of placedKids(parent)) {
      if (other === id) continue;
      const rect = rects.get(other);
      if (rect === undefined || !overlaps(grown, rect)) continue;
      if (++pushes > PUSHES) return false;
      const right = grown.x + grown.width + SPACING - rect.x;
      const down = grown.y + grown.height + SPACING - rect.y;
      const [dx, dy] =
        rect.x >= old.x + old.width
          ? [right, 0]
          : rect.y >= old.y + old.height
            ? [0, down]
            : right <= down
              ? [right, 0]
              : [0, down];
      move(other, dx, dy);
      if (!pushAround(other, rect)) return false;
    }
    return true;
  };

  const fit = (id: string | null): boolean => {
    if (id === null) return true;
    const old = rects.get(id);
    if (old === undefined) return true;
    const element = byId.get(id);
    if (element === undefined) return true;
    const padding = paddingOf(element, graph);
    let next = old;
    for (const { id: kid } of placedKids(id)) {
      const rect = rects.get(kid);
      if (rect === undefined) continue;
      next = union(next, {
        x: rect.x - padding.left,
        y: rect.y - padding.top,
        width: rect.width + padding.left + padding.right,
        height: rect.height + padding.top + padding.bottom,
      });
    }
    const least = frameLeastWidthOf(element, graph);
    if (next.width < least) next = { ...next, width: least };
    if (same(next, old)) return true;
    rects.set(id, next);
    return pushAround(id, old) && fit(element.parent);
  };

  const refit = (id: string | null): boolean => {
    if (id === null) return true;
    const old = rects.get(id);
    const element = byId.get(id);
    if (old === undefined || element === undefined) return true;
    const [first, ...others] = placedKids(id).map(({ id: kid }) =>
      rects.get(kid)!,
    );
    if (first === undefined) return refit(element.parent);
    const box = others.reduce((all, rect) => union(all, rect), first);
    const padding = paddingOf(element, graph);
    const x = Math.min(old.x, box.x - padding.left);
    const y = Math.min(old.y, box.y - padding.top);
    const next = {
      x,
      y,
      width: Math.max(
        frameLeastWidthOf(element, graph),
        box.x + box.width + padding.right - x,
      ),
      height: Math.max(HEIGHT, box.y + box.height + padding.bottom - y),
    };
    if (same(next, old)) return true;
    rects.set(id, next);
    return pushAround(id, old) && refit(element.parent);
  };

  const now = new Map(graph.elements.map(({ id, parent }) => [id, parent]));
  const leftBehind = new Set<string>();
  for (const { element } of previous)
    if (
      element.parent !== null &&
      rects.has(element.parent) &&
      now.get(element.id) !== element.parent
    )
      leftBehind.add(element.parent);

  const settle = () =>
    [...framed]
      .sort((a, b) => ancestorsOf(b).length - ancestorsOf(a).length)
      .every((id) => lift(id) && refit(id)) &&
    resized.every(
      ({ id, old }) =>
        fit(kidsOf(id).length > 0 ? id : null) &&
        pushAround(id, old) &&
        fit(byId.get(id)?.parent ?? null),
    ) &&
    [...leftBehind].every((id) => lift(id) && refit(id));

  const lift = (id: string): boolean => {
    const frame = rects.get(id);
    const element = byId.get(id);
    if (frame === undefined || element === undefined) return true;
    const held = placedKids(id);
    const top = Math.min(...held.map(({ id: kid }) => rects.get(kid)!.y));
    const gap = top - (frame.y + paddingOf(element, graph).top);
    if (held.length > 0 && gap > 0)
      for (const { id: kid } of held) move(kid, 0, -gap);
    return true;
  };

  const placed = (): PlacedElement[] => {
    const out: PlacedElement[] = [];
    const walk = (parent: string | null) => {
      const origin = parent === null ? null : rects.get(parent)!;
      for (const element of kidsOf(parent)) {
        const rect = rects.get(element.id)!;
        out.push({
          element,
          holds: kidsOf(element.id).length > 0,
          x: rect.x - (origin?.x ?? 0),
          y: rect.y - (origin?.y ?? 0),
          width: rect.width,
          height: rect.height,
        });
        walk(element.id);
      }
    };
    walk(null);
    return out;
  };

  return {
    rects,
    byId,
    kidsOf,
    placedKids,
    descendantsOf,
    ancestorsOf,
    move,
    fit,
    refit,
    pushAround,
    shove,
    settle,
    placed,
  };
}

export type CanvasPoint = Point;

export type CanvasRect = Rect;

export function refusing(
  workspace: ReturnType<typeof workspaceOf>,
  graph: ExplorationGraph,
  id: string,
  together: readonly string[] = [],
): Rect[] {
  const { rects, placedKids, descendantsOf, ancestorsOf } = workspace;
  const own = new Set([
    id,
    ...descendantsOf(id),
    ...ancestorsOf(id),
    ...together.flatMap((each) => [each, ...descendantsOf(each)]),
  ]);
  return graph.elements
    .filter(({ id: other }) => !own.has(other) && placedKids(other).length > 0)
    .flatMap(({ id: other }) => {
      const rect = rects.get(other);
      return rect === undefined ? [] : [rect];
    });
}
