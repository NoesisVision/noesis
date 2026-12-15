import { byIdOf } from '#/shared/collections.ts';
import { type ElementPicks, NO_PICKS } from './exploration-choice.ts';
import {
  DRAWN_RELATIONS,
  drawnIdOf,
  type DrawnRelationKind,
  type RelationKind,
} from './exploration-relations.ts';
import type { Slot, SlotRelation } from './exploration-slots.ts';
import {
  type Exploration,
  type ExploredElement,
  groupOf,
} from './exploration.model.ts';

export interface DrawnElement extends ExploredElement {
  parent: string | null;
}

export interface DrawnRelation {
  id: string;
  kind: DrawnRelationKind;
  source: string;
  target: string;
}

export interface Badge extends Slot {
  onDiagram: boolean;
}

export interface ExplorationGraph {
  elements: DrawnElement[];
  relations: DrawnRelation[];
  badges: ReadonlyMap<string, readonly Badge[]>;
  folded: ReadonlySet<string>;
  noOutput: ReadonlySet<string>;
  parentless: ReadonlySet<string>;
  slotsHiddenOn?: ReadonlySet<string>;
  sequenced?: ReadonlySet<string>;
}

export type SlotGroup = 'state' | 'signature';

export type SlotsHidden = Readonly<Record<SlotGroup, ReadonlySet<string>>>;

export const NO_SLOTS_HIDDEN: SlotsHidden = {
  state: new Set(),
  signature: new Set(),
};

const slotGroupOf = (relation: SlotRelation): SlotGroup =>
  relation === 'state' ? 'state' : 'signature';

const SLOT_RELATIONS: ReadonlySet<DrawnRelationKind> = new Set<SlotRelation>([
  'state',
  'input',
  'output',
]);
const NONE_BY_SLOT: ReadonlySet<string> = new Set();

export function graphOf(
  exploration: Exploration,
  {
    hidden,
    relations,
    picks = NO_PICKS,
    slotsHidden = NO_SLOTS_HIDDEN,
  }: {
    hidden: ReadonlySet<string>;
    relations: ReadonlySet<RelationKind>;
    picks?: ElementPicks;
    slotsHidden?: SlotsHidden;
  },
): ExplorationGraph {
  const byId = byIdOf(exploration.elements);
  const shown = exploration.elements.filter(
    (element) =>
      picks.added.has(element.id) ||
      (!picks.removed.has(element.id) && !hidden.has(groupOf(element))),
  );
  const isShown = new Set(shown.map(({ id }) => id));
  const containerOf = (element: ExploredElement) => {
    let id = element.container;
    while (id !== null && !isShown.has(id))
      id = byId.get(id)?.container ?? null;
    return id;
  };
  const nested = relations.has('contains') || relations.has('isPartOf');

  const inside = (id: string, around: string): boolean => {
    for (let at = byId.get(id); at !== undefined;) {
      const holder = containerOf(at);
      if (holder === null) return false;
      if (holder === around) return true;
      at = byId.get(holder);
    }
    return false;
  };
  const apart = (one: string, other: string) =>
    !nested || (!inside(one, other) && !inside(other, one));

  const hid = (kind: DrawnRelationKind, holder: string) =>
    SLOT_RELATIONS.has(kind) &&
    slotsHidden[slotGroupOf(kind as SlotRelation)].has(holder);
  const drawn: DrawnRelation[] = [];
  for (const { kind } of DRAWN_RELATIONS) {
    if (!relations.has(kind)) continue;
    for (const [source, target] of exploration.edges[kind])
      if (
        isShown.has(source) &&
        isShown.has(target) &&
        apart(source, target) &&
        !hid(kind, source)
      )
        drawn.push({
          id: drawnIdOf(kind, source, target),
          kind,
          source,
          target,
        });
  }

  const elements = shown.map((element) => ({
    ...element,
    parent: nested ? containerOf(element) : null,
  }));
  const bySlot = picks.bySlot ?? NONE_BY_SLOT;
  const kept = new Set([...picks.added].filter((id) => !bySlot.has(id)));
  for (const relation of drawn)
    if (!SLOT_RELATIONS.has(relation.kind)) {
      kept.add(relation.source);
      kept.add(relation.target);
    }
  for (const element of elements)
    if (element.parent !== null) kept.add(element.parent);
  const folded = new Set(
    drawn
      .filter(
        ({ kind, target }) => SLOT_RELATIONS.has(kind) && !kept.has(target),
      )
      .map(({ target }) => target),
  );
  const onCards = elements.filter(({ id }) => !folded.has(id));
  const onDiagram = new Set(onCards.map(({ id }) => id));
  const badges = new Map<string, readonly Badge[]>();
  const noOutput = new Set<string>();
  for (const { id, kind } of onCards) {
    const held = exploration.slots.of.get(id) ?? [];
    const carried = held
      .filter(
        (slot) =>
          relations.has(slot.relation) &&
          !slotsHidden[slotGroupOf(slot.relation)].has(id),
      )
      .map((slot) => ({ ...slot, onDiagram: onDiagram.has(slot.type) }));
    if (carried.length > 0) badges.set(id, carried);
    if (saysNoOutput(kind, held, relations) && !slotsHidden.signature.has(id))
      noOutput.add(id);
  }
  return {
    elements: onCards,
    relations: drawn.filter(({ kind }) => !SLOT_RELATIONS.has(kind)),
    badges,
    folded,
    noOutput,
    slotsHiddenOn: new Set(
      onCards
        .filter(
          ({ id }) =>
            slotsHidden.state.has(id) || slotsHidden.signature.has(id),
        )
        .map(({ id }) => id),
    ),
    parentless: new Set(
      onCards
        .filter(
          ({ container }) => container !== null && !isShown.has(container),
        )
        .map(({ id }) => id),
    ),
  };
}

const saysNoOutput = (
  kind: ExploredElement['kind'],
  held: readonly Slot[],
  relations: ReadonlySet<RelationKind>,
) =>
  kind === 'behavior' &&
  relations.has('output') &&
  !held.some(({ relation }) => relation === 'output');

export function slotGroupsOf(
  exploration: Exploration,
  elements: readonly DrawnElement[],
  relations: ReadonlySet<RelationKind>,
): ReadonlyMap<string, readonly SlotGroup[]> {
  const groups = new Map<string, readonly SlotGroup[]>();
  for (const { id, kind } of elements) {
    const held = exploration.slots.of.get(id) ?? [];
    const has = (group: SlotGroup) =>
      held.some(
        (slot) =>
          slotGroupOf(slot.relation) === group && relations.has(slot.relation),
      ) ||
      (group === 'signature' && saysNoOutput(kind, held, relations));
    const carried = (['state', 'signature'] as const).filter(has);
    if (carried.length > 0) groups.set(id, carried);
  }
  return groups;
}

export function relatedTo(graph: ExplorationGraph, id: string | null) {
  const relations = new Set<string>();
  const elements = new Set<string>();
  if (id === null) return { relations, elements };
  for (const relation of graph.relations)
    if (relation.source === id || relation.target === id) {
      relations.add(relation.id);
      elements.add(relation.source === id ? relation.target : relation.source);
    }
  for (const element of graph.elements) {
    if (element.parent === id) elements.add(element.id);
    if (element.id === id && element.parent !== null)
      elements.add(element.parent);
  }
  for (const [holder, carried] of graph.badges)
    for (const { type, onDiagram } of carried) {
      if (type === id) elements.add(holder);
      if (holder === id && onDiagram) elements.add(type);
    }
  return { relations, elements };
}

export function relatedToAll(graph: ExplorationGraph, ids: readonly string[]) {
  const relations = new Set<string>();
  const elements = new Set<string>();
  for (const id of ids) {
    const one = relatedTo(graph, id);
    for (const relation of one.relations) relations.add(relation);
    for (const element of one.elements) elements.add(element);
  }
  return { relations, elements };
}

export function removalOf(
  graph: ExplorationGraph,
  ids: readonly string[],
): string[] {
  const gone = new Set<string>();
  const take = (id: string) => {
    if (gone.has(id)) return;
    gone.add(id);
    for (const element of graph.elements)
      if (element.parent === id) take(element.id);
  };
  for (const id of ids) take(id);
  return [...gone];
}

export type HowMuchDrawn = boolean | 'mixed';

export function howMuchDrawn(
  exploration: Exploration,
  drawn: ReadonlySet<string>,
): ReadonlyMap<string, HowMuchDrawn> {
  const kids = new Map<string, string[]>();
  for (const { id, container } of exploration.elements)
    if (container !== null)
      kids.set(container, [...(kids.get(container) ?? []), id]);
  const much = new Map<string, HowMuchDrawn>();
  const count = (id: string): [all: number, drawn: number] => {
    let all = 1;
    let on = drawn.has(id) ? 1 : 0;
    for (const kid of kids.get(id) ?? []) {
      const [inside, insideOn] = count(kid);
      all += inside;
      on += insideOn;
    }
    much.set(id, on === 0 ? false : on === all ? true : 'mixed');
    return [all, on];
  };
  for (const { id, container } of exploration.elements)
    if (container === null) count(id);
  return much;
}
