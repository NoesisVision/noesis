import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

type WireChangeSet = NonNullable<DesignDocumentInput['buildingBlocks']>;

export type ChangeSetInput<Item, Key> = {
  [Part in keyof WireChangeSet]: Part extends 'removed'
    ? Key[] | undefined
    : Item[] | undefined;
};

export const writtenIn = <Item>(
  set: ChangeSetInput<Item, unknown> | undefined,
): Item[] => [...(set?.added ?? []), ...(set?.modified ?? [])];

const KEPT = Symbol('kept from the model');

export const kept = <Item extends object>(item: Item): Item => ({
  ...item,
  [KEPT]: true,
});

export const isKept = (item: unknown): boolean =>
  typeof item === 'object' && item !== null && KEPT in item;

export function* named<Item>(
  set: ChangeSetInput<Item, unknown> | undefined,
): Generator<[Item, OutlineChange]> {
  for (const item of set?.added ?? [])
    yield [item, isKept(item) ? 'unchanged' : 'added'];
  for (const item of set?.modified ?? []) yield [item, 'modified'];
}

export function* changed<Item, Key>(
  set: ChangeSetInput<Item, Key> | undefined,
): Generator<[Item | Key, OutlineChange]> {
  yield* named(set);
  for (const key of set?.removed ?? []) yield [key, 'removed'];
}

export const idsIn = <Item extends { id: string }>(
  set: ChangeSetInput<Item, string> | undefined,
): string[] => [...writtenIn(set).map(({ id }) => id), ...(set?.removed ?? [])];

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
