import {
  type Badge,
  type DrawnElement,
  type ExplorationGraph,
  inPlacingOrder,
  stepsBackFirst,
} from '../../system-model-exploration.ts';
import { signatureLinesOf, signatureLineWidthOf } from './badge-signature.ts';

export interface Placement {
  elements: PlacedElement[];
}

export interface PlacedElement {
  element: DrawnElement;
  holds: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const HEIGHT = 56;
const MIN_WIDTH = 180;
const MAX_WIDTH = 300;
export const widthOf = (name: string) =>
  Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, name.length * 7.5 + 116));

export const FAR_NAME_SCALE = 2;
const FAR_CARD_INSET = 44;
const FAR_FRAME_INSET = 24;
const FRAME_LABEL_PADDING = 16;
export const MODULE_NAME_SCALE = 1.5;

const letterWidthOf = (letter: string) => {
  if (/[MWmw]/.test(letter)) return 13.5;
  if (/[Iijlftr .]/.test(letter)) return 5.2;
  return /[A-Z]/.test(letter) ? 10 : 8.6;
};

export const nameWidthOf = (name: string) => {
  let width = 22;
  for (const letter of name) width += letterWidthOf(letter);
  return Math.ceil(width);
};

export const nameWordsOf = (name: string) =>
  name.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[._-])/);

const BEHAVIOR_INSET = 18 + 72 + 2;

const cardWidthOf = (element: DrawnElement) =>
  Math.max(
    widthOf(element.name),
    element.kind === 'behavior'
      ? BEHAVIOR_INSET + nameWidthOf(element.name)
      : 0,
    stepsBackFirst(element)
      ? 0
      : FAR_CARD_INSET + nameWidthOf(element.name) * FAR_NAME_SCALE,
  );

const frameWidthOf = ({ name, kind }: Pick<DrawnElement, 'name' | 'kind'>) =>
  Math.max(
    widthOf(name) + 32,
    FAR_FRAME_INSET +
      (nameWidthOf(name) + FRAME_LABEL_PADDING) *
        FAR_NAME_SCALE *
        (kind === 'module' ? MODULE_NAME_SCALE : 1),
  );

export interface Padding {
  top: number;
  left: number;
  bottom: number;
  right: number;
}
export const PADDING: Readonly<Padding> = {
  top: 60,
  left: 16,
  bottom: 40,
  right: 16,
};
export const MODULE_TOP = 104;
const MODULE_PADDING: Readonly<Padding> = { ...PADDING, top: MODULE_TOP };

const BADGES_TOP = 32;
const FRAME_BADGES_TOP = 36;
const BADGES_BOTTOM = 10;
const BADGES_INSET = 16;
export const SIGNATURE_LINE = 20;
const SIGNATURE_BOX = 9;
const MAX_BADGED_WIDTH = 420;
const NO_BADGES: readonly Badge[] = [];

type Carrying = Pick<ExplorationGraph, 'badges'> &
  Partial<
    Pick<
      ExplorationGraph,
      'noOutput' | 'parentless' | 'slotsHiddenOn' | 'sequenced'
    >
  >;

const BUTTON_ROOM = 24;
const buttonRoomOf = (
  element: DrawnElement,
  { parentless, slotsHiddenOn, sequenced }: Carrying,
) =>
  (parentless?.has(element.id) === true ? BUTTON_ROOM : 0) +
  (slotsHiddenOn?.has(element.id) === true ? BUTTON_ROOM : 0) +
  (sequenced?.has(element.id) === true ? BUTTON_ROOM : 0);

function badgeBlockOf(
  element: DrawnElement,
  least: number,
  { badges, noOutput }: Carrying,
): { width: number; height: number } {
  const lines = signatureLinesOf(
    badges.get(element.id) ?? NO_BADGES,
    noOutput?.has(element.id),
  );
  if (lines.length === 0) return { width: least, height: 0 };
  return {
    width: Math.max(
      least,
      Math.min(
        MAX_BADGED_WIDTH,
        2 * BADGES_INSET +
          2 * SIGNATURE_BOX +
          Math.max(...lines.map(signatureLineWidthOf)),
      ),
    ),
    height: lines.length * SIGNATURE_LINE + 2 * SIGNATURE_BOX,
  };
}

export function cardSizeOf(element: DrawnElement, carrying: Carrying) {
  const { width, height } = badgeBlockOf(
    element,
    cardWidthOf(element) + buttonRoomOf(element, carrying),
    carrying,
  );
  if (height === 0) return { width, height: HEIGHT };
  return { width, height: BADGES_TOP + height + BADGES_BOTTOM };
}

export const frameLeastWidthOf = (element: DrawnElement, carrying: Carrying) =>
  badgeBlockOf(
    element,
    frameWidthOf(element) + buttonRoomOf(element, carrying),
    carrying,
  ).width;

export function paddingOf(
  element: DrawnElement,
  carrying: Carrying,
): Readonly<Padding> {
  const { height } = badgeBlockOf(element, frameWidthOf(element), carrying);
  const round = element.kind === 'module' ? MODULE_PADDING : PADDING;
  if (height === 0) return round;
  return {
    ...round,
    top: FRAME_BADGES_TOP + height + BADGES_BOTTOM,
  };
}

export const SPACING = 96;

export interface Box {
  width: number;
  height: number;
}

export interface Round {
  across: number;
  down: number;
  least: number;
}
const NOTHING_ROUND: Round = { across: 0, down: 0, least: 0 };

export interface SetOut {
  at: readonly { x: number; y: number }[];
  width: number;
  height: number;
}

export type SetOutOf = (
  parent: string | null,
  kids: readonly DrawnElement[],
  boxes: readonly Box[],
  round: Round,
) => SetOut;

function packedWithin(boxes: readonly Box[], limit: number) {
  let line = [{ from: 0, to: Infinity, down: 0 }];
  const at: { x: number; y: number }[] = [];
  let width = 0;
  let height = 0;
  let next = Infinity;
  let row = { top: 0, along: 0, bottom: 0, under: 0 };
  let last: { x: number; y: number } | null = null;
  for (const box of boxes) {
    let spot: { x: number; y: number } | null = null;
    if (last === null || last.y === row.top) {
      if (row.along === 0 || row.along + box.width <= limit)
        spot = { x: row.along, y: row.top };
      else next = Math.min(next, row.along + box.width);
    }
    if (spot === null && last !== null)
      for (const { from: x } of line) {
        if (x + box.width > limit) continue;
        let clear = 0;
        for (const { from, to, down } of line)
          if (from < x + box.width + SPACING && to > x)
            clear = Math.max(clear, down);
        const y: number = x > last.x ? Math.max(clear, last.y) : clear;
        const after = y > last.y || (y === last.y && x > last.x);
        if (
          y > row.top &&
          after &&
          y + box.height <= row.bottom &&
          (spot === null || y < spot.y)
        )
          spot = { x, y };
      }
    if (spot === null) {
      row = { top: row.under + SPACING, along: 0, bottom: 0, under: 0 };
      spot = { x: 0, y: row.top };
    }
    at.push(spot);
    last = spot;
    const under = spot.y + box.height;
    if (spot.y === row.top) {
      row.along = spot.x + box.width + SPACING;
      row.bottom = Math.max(row.bottom, under);
    }
    row.under = Math.max(row.under, under);
    width = Math.max(width, spot.x + box.width);
    height = Math.max(height, under);
    const from = spot.x;
    const to = from + box.width + SPACING;
    const lowered: typeof line = [];
    let added = false;
    for (const stretch of line) {
      if (stretch.from < from)
        lowered.push(stretch.to <= from ? stretch : { ...stretch, to: from });
      if (stretch.to <= to) continue;
      if (!added) lowered.push({ from, to, down: under + SPACING });
      added = true;
      lowered.push(stretch.from >= to ? stretch : { ...stretch, from: to });
    }
    line = lowered;
  }
  return { at, width, height, next };
}

const STAYING_SLACK = 1.25;

const WIDE_ENOUGH = 2;

const AS_SMALL = 1.05;

export function setOutInSquare(
  boxes: readonly Box[],
  round: Round = NOTHING_ROUND,
  movedOf?: (at: readonly { x: number; y: number }[]) => number,
) {
  let limit = Math.max(0, ...boxes.map(({ width }) => width));
  const tried: {
    rows: ReturnType<typeof packedWithin>;
    around: number;
    side: number;
    room: number;
  }[] = [];
  for (;;) {
    const rows = packedWithin(boxes, limit);
    const width = Math.max(round.least, rows.width + round.across);
    const height = rows.height + round.down;
    tried.push({
      rows,
      around: width + height,
      side: Math.max(width, height),
      room: width * height,
    });
    const across = rows.width + round.across;
    if (rows.next === Infinity || across >= height * WIDE_ENOUGH) break;
    limit = rows.next;
  }
  const least = Math.min(...tried.map(({ around }) => around));
  const best = (a: (typeof tried)[number], b: (typeof tried)[number]) => {
    const [small, alsoSmall] = [a, b].map(
      ({ around }) => around <= least * AS_SMALL,
    );
    if (small !== alsoSmall) return small ? -1 : 1;
    return small
      ? a.side - b.side || a.room - b.room
      : a.around - b.around || a.room - b.room;
  };
  if (movedOf === undefined) return tried.toSorted(best)[0]!.rows;
  return tried
    .filter(({ around }) => around <= least * STAYING_SLACK)
    .map((each) => ({ ...each, moved: movedOf(each.rows.at) }))
    .toSorted((a, b) => a.moved - b.moved || best(a, b))[0]!.rows;
}

export type Stood = ReadonlyMap<string, { x: number; y: number }>;

const STAYS_WITHIN = 0.5;

export const staysAt = (
  stood: Stood,
  id: string,
  x: number,
  y: number,
): boolean => {
  const was = stood.get(id);
  return (
    was === undefined ||
    (Math.abs(was.x - x) <= STAYS_WITHIN && Math.abs(was.y - y) <= STAYS_WITHIN)
  );
};

export type KidsOf = (parent: string | null) => readonly DrawnElement[];

const NO_KIDS: readonly DrawnElement[] = [];

export function childrenOf(
  graph: Pick<ExplorationGraph, 'elements'>,
): Map<string | null, DrawnElement[]> {
  const children = new Map<string | null, DrawnElement[]>();
  for (const element of graph.elements) {
    const held = children.get(element.parent);
    if (held === undefined) children.set(element.parent, [element]);
    else held.push(element);
  }
  return children;
}

export function placedIn(
  graph: ExplorationGraph,
  kidsOf: KidsOf,
  within: string | null = null,
  stood?: Stood,
  setOutOf?: SetOutOf,
): Placement {
  const setOut = (
    parent: string | null,
    corner: Readonly<Padding>,
    round: Round,
  ) => {
    const kids = kidsOf(parent);
    const sized = kids.map(sizeOf);
    const from =
      parent === within && frame !== undefined
        ? paddingOf(frame, graph)
        : corner;
    const rows =
      setOutOf?.(parent, kids, sized, round) ??
      setOutInSquare(
        sized,
        round,
        stood === undefined
          ? undefined
          : (at) =>
              kids.reduce(
                (moved, { id }, each) =>
                  staysAt(
                    stood,
                    id,
                    from.left + at[each]!.x,
                    from.top + at[each]!.y,
                  )
                    ? moved
                    : moved + 1,
                0,
              ),
      );
    return {
      width: rows.width,
      height: rows.height,
      placed: kids.flatMap((element, at): PlacedElement[] => {
        const { width, height, holds, inside } = sized[at]!;
        const spot = rows.at[at]!;
        return [
          {
            element,
            holds,
            x: corner.left + spot.x,
            y: corner.top + spot.y,
            width,
            height,
          },
          ...inside,
        ];
      }),
    };
  };

  const sizeOf = (
    element: DrawnElement,
  ): Box & { holds: boolean; inside: PlacedElement[] } => {
    if (kidsOf(element.id).length === 0)
      return { ...cardSizeOf(element, graph), holds: false, inside: [] };
    const round = roundOf(element);
    const held = setOut(element.id, paddingOf(element, graph), round);
    return {
      width: Math.max(round.least, held.width + round.across),
      height: Math.max(HEIGHT, held.height + round.down),
      holds: true,
      inside: held.placed,
    };
  };

  const roundOf = (frame: DrawnElement): Round => {
    const padding = paddingOf(frame, graph);
    return {
      across: padding.left + padding.right,
      down: padding.top + padding.bottom,
      least: frameLeastWidthOf(frame, graph),
    };
  };

  const frame =
    within === null
      ? undefined
      : graph.elements.find(({ id }) => id === within);
  return {
    elements: setOut(
      within,
      NO_PADDING,
      frame === undefined ? NOTHING_ROUND : roundOf(frame),
    ).placed,
  };
}

export function inGraphOrder(
  graph: Pick<ExplorationGraph, 'elements'>,
  placed: readonly PlacedElement[],
): PlacedElement[] {
  const byId = new Map(placed.map((each) => [each.element.id, each]));
  const children = childrenOf(graph);
  const out: PlacedElement[] = [];
  const walk = (parent: string | null) => {
    for (const { id } of children.get(parent) ?? NO_KIDS) {
      const one = byId.get(id);
      if (one !== undefined) out.push(one);
      walk(id);
    }
  };
  walk(null);
  return out;
}

export function layoutExploration(
  graph: ExplorationGraph,
  within: string | null = null,
): Placement {
  const ordered = new Map(
    [...childrenOf(graph)].map(([parent, kids]) => [
      parent,
      inPlacingOrder(kids),
    ]),
  );
  return placedIn(graph, (parent) => ordered.get(parent) ?? NO_KIDS, within);
}

const NO_PADDING: Readonly<Padding> = { top: 0, left: 0, bottom: 0, right: 0 };

export const layoutWithin = (
  graph: ExplorationGraph,
  id: string,
): PlacedElement[] => layoutExploration(graph, id).elements;
