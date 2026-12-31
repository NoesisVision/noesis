import type {
  Exploration,
  ExploredElement,
  ModelSlots,
  Slot,
} from './system-model-exploration.ts';

export interface BoundaryPart {
  slot: Slot;
  element: ExploredElement | null;
  module: string | null;
  parts: readonly BoundaryPart[];
  behaviors: readonly ExploredElement[];
}

type OutsideWork = 'creates' | 'loads' | 'saves';

interface OutsideBlock {
  element: ExploredElement;
  works: readonly OutsideWork[];
}

export interface Boundary {
  root: ExploredElement;
  parts: readonly BoundaryPart[];
  behaviors: readonly ExploredElement[];
  outside: readonly OutsideBlock[];
}

type Elements = ReadonlyMap<string, ExploredElement>;

const WORKS: readonly {
  pattern: ExploredElement['pattern'];
  relation: Slot['relation'];
  work: OutsideWork;
}[] = [
  { pattern: 'factory', relation: 'output', work: 'creates' },
  { pattern: 'repository', relation: 'output', work: 'loads' },
  { pattern: 'repository', relation: 'input', work: 'saves' },
];

const isAggregate = (element: ExploredElement) =>
  element.pattern === 'aggregate';

const isPart = (element: ExploredElement) =>
  element.pattern === 'entity' || element.pattern === 'value_object';

const stateOf = (slots: ModelSlots, holder: string) =>
  (slots.of.get(holder) ?? []).filter(({ relation }) => relation === 'state');

const behaviorsOf = (slots: ModelSlots, elements: Elements, holder: string) =>
  (slots.behaviors.get(holder) ?? []).flatMap(
    ({ id }) => elements.get(id) ?? [],
  );

const heldBy = (elements: Elements, slot: Slot, way: readonly string[]) => {
  const element = elements.get(slot.type);
  return element === undefined ||
    isAggregate(element) ||
    way.includes(slot.type)
    ? null
    : element;
};

const moduleApartOf = (
  elements: Elements,
  element: ExploredElement | undefined,
  root: string,
) =>
  element === undefined ||
  element.container === null ||
  element.container === elements.get(root)?.container
    ? null
    : (elements.get(element.container)?.name ?? null);

function partsOf(
  slots: ModelSlots,
  elements: Elements,
  way: readonly [string, ...string[]],
): BoundaryPart[] {
  return stateOf(slots, way.at(-1) ?? way[0]).map((slot) => {
    const element = elements.get(slot.type);
    const held = heldBy(elements, slot, way);
    return {
      slot,
      element: element ?? null,
      module: moduleApartOf(elements, element, way[0]),
      parts: held === null ? [] : partsOf(slots, elements, [...way, held.id]),
      behaviors: held === null ? [] : behaviorsOf(slots, elements, held.id),
    };
  });
}

function outsideOf(
  slots: ModelSlots,
  elements: Elements,
  aggregate: string,
): OutsideBlock[] {
  return [...slots.behaviors].flatMap(([holder, behaviors]) => {
    const element = elements.get(holder);
    if (element === undefined) return [];
    const touching = behaviors
      .flatMap(({ id }) => slots.of.get(id) ?? [])
      .filter(({ type }) => type === aggregate);
    const works = WORKS.filter(
      ({ pattern, relation }) =>
        pattern === element.pattern &&
        touching.some((slot) => slot.relation === relation),
    ).map(({ work }) => work);
    return works.length === 0 ? [] : [{ element, works }];
  });
}

export function boundaryOf(
  { slots }: Pick<Exploration, 'slots'>,
  elements: Elements,
  id: string,
): Boundary | null {
  const root = elements.get(id);
  if (root === undefined || !(isAggregate(root) || isPart(root))) return null;
  return {
    root,
    parts: partsOf(slots, elements, [id]),
    behaviors: behaviorsOf(slots, elements, id),
    outside: isAggregate(root) ? outsideOf(slots, elements, id) : [],
  };
}

function insideOf(slots: ModelSlots, elements: Elements, aggregate: string) {
  const inside = [aggregate];
  for (const holder of inside)
    for (const slot of stateOf(slots, holder)) {
      const held = heldBy(elements, slot, inside);
      if (held !== null) inside.push(held.id);
    }
  return inside;
}

export function boundariesOf(
  { slots }: Pick<Exploration, 'slots'>,
  elements: Elements,
): ReadonlyMap<string, readonly string[]> {
  const boundaries = new Map<string, string[]>();
  const aggregates = [...elements.values()]
    .filter(isAggregate)
    .toSorted((a, b) => a.name.localeCompare(b.name));
  for (const { id } of aggregates)
    for (const held of insideOf(slots, elements, id))
      boundaries.set(held, [...(boundaries.get(held) ?? []), id]);
  for (const element of elements.values())
    if (isPart(element) && !boundaries.has(element.id))
      boundaries.set(element.id, [element.id]);
  return boundaries;
}
