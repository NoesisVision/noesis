import {
  type Exploration,
  type ExploredElement,
  groupOf,
} from './exploration.model.ts';

export interface ElementPicks {
  added: ReadonlySet<string>;
  removed: ReadonlySet<string>;
  bySlot?: ReadonlySet<string>;
}

export const NO_PICKS: ElementPicks = { added: new Set(), removed: new Set() };

export function picked(
  picks: ElementPicks,
  id: string,
  shown: boolean,
  bySlot = false,
): ElementPicks {
  const added = new Set(picks.added);
  const removed = new Set(picks.removed);
  const slotted = new Set(picks.bySlot);
  if (shown) {
    added.add(id);
    removed.delete(id);
  } else {
    removed.add(id);
    added.delete(id);
  }
  if (shown && bySlot) slotted.add(id);
  else slotted.delete(id);
  return { added, removed, bySlot: slotted };
}

export interface ElementChoice {
  shown: ReadonlySet<string>;
  picks: ElementPicks;
}

export const NOTHING_CHOSEN: ElementChoice = {
  shown: new Set(),
  picks: NO_PICKS,
};

export function choiceWithin(
  choice: ElementChoice,
  exploration: Exploration,
): ElementChoice {
  const ids = new Set(exploration.elements.map(({ id }) => id));
  const groups = new Set(exploration.elements.map(groupOf));
  const kept = (names: ReadonlySet<string>, holds: Set<string>) =>
    new Set([...names].filter((name) => holds.has(name)));
  return {
    shown: kept(choice.shown, groups),
    picks: {
      added: kept(choice.picks.added, ids),
      removed: kept(choice.picks.removed, ids),
      bySlot: kept(choice.picks.bySlot ?? new Set(), ids),
    },
  };
}

export function hiddenBy(
  choice: ElementChoice,
  exploration: Exploration,
): ReadonlySet<string> {
  return new Set(
    exploration.elements
      .map(groupOf)
      .filter((group) => !choice.shown.has(group)),
  );
}

export const pickedAll = (
  picks: ElementPicks,
  ids: readonly string[],
  shown: boolean,
  bySlot = false,
): ElementPicks =>
  ids.reduce((each, id) => picked(each, id, shown, bySlot), picks);

export function pickedIn(
  picks: ElementPicks,
  ids: readonly string[],
  elements: ReadonlyMap<string, ExploredElement>,
  bySlot = false,
): ElementPicks {
  const blocks = ids.flatMap((id) => {
    const element = elements.get(id);
    return element?.kind === 'behavior' && element.container !== null
      ? [element.container]
      : [];
  });
  return pickedAll(pickedAll(picks, ids, true, bySlot), blocks, true);
}
