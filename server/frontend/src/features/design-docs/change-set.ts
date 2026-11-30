import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

/** The wire form of the server's widest change set: added, removed and modified. */
type WireChangeSet = NonNullable<DesignDocumentInput['buildingBlocks']>;

/**
 * What a design does to one collection, as the JSON form spells it: the
 * server's change set, its parts kept as the contract has them and filled
 * with the given items and keys. A set with no `modified` part, such as a
 * design's `needs`, fits too.
 */
export type ChangeSetInput<Item, Key> = {
  [Part in keyof WireChangeSet]: Part extends 'removed'
    ? Key[] | undefined
    : Item[] | undefined;
};

/** Every item the design spells out: added, then modified. Removals are keys, not items. */
export const writtenIn = <Item>(
  set: ChangeSetInput<Item, unknown> | undefined,
): Item[] => [...(set?.added ?? []), ...(set?.modified ?? [])];

/*
 * An item of the model carried among a design's to read it in place — the
 * behaviors of a block the design changes that it does not name, say. It
 * sits with what the design adds, so every reader of a set finds it, and
 * says it is no change of the design's. A symbol, so a copy of it keeps it.
 */
const KEPT = Symbol('kept from the model');

/** The item marked as the model's own, carried among a design's: read as unchanged. */
export const kept = <Item extends object>(item: Item): Item => ({
  ...item,
  [KEPT]: true,
});

/** Whether the item is the model's own, carried among a design's (`kept`). */
export const isKept = (item: unknown): boolean =>
  typeof item === 'object' && item !== null && KEPT in item;

/** Every item the design spells out, with what it does to it; nothing, to one it only carries. */
export function* named<Item>(
  set: ChangeSetInput<Item, unknown> | undefined,
): Generator<[Item, OutlineChange]> {
  for (const item of set?.added ?? [])
    yield [item, isKept(item) ? 'unchanged' : 'added'];
  for (const item of set?.modified ?? []) yield [item, 'modified'];
}

/** Every item and every removal's key, each with what the design does to it. */
export function* changed<Item, Key>(
  set: ChangeSetInput<Item, Key> | undefined,
): Generator<[Item | Key, OutlineChange]> {
  yield* named(set);
  for (const key of set?.removed ?? []) yield [key, 'removed'];
}

/** The id of every element a set names: the ones it adds, changes and removes. */
export const idsIn = <Item extends { id: string }>(
  set: ChangeSetInput<Item, string> | undefined,
): string[] => [...writtenIn(set).map(({ id }) => id), ...(set?.removed ?? [])];

/** The relations of a design that point at something: those it adds, and the keys of those it removes. */
export const pointingRelations = (doc: DesignDocumentInput) => [
  ...(doc.relations?.added ?? []),
  ...(doc.relations?.removed ?? []),
];

export function findById<Item extends { id: string }>(
  set: ChangeSetInput<Item, string> | undefined,
  id: string,
): Item | null {
  const matches = (item: Item) => item.id === id;
  return set?.added?.find(matches) ?? set?.modified?.find(matches) ?? null;
}

export function findByName<Item extends { name: string }>(
  set: ChangeSetInput<Item, unknown> | undefined,
  name: string,
): Item | null {
  const matches = (item: Item) => item.name === name;
  return set?.added?.find(matches) ?? set?.modified?.find(matches) ?? null;
}
