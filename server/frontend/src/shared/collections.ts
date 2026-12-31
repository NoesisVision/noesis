export function recordOf<Key extends string, Value>(
  keys: readonly Key[],
  valueOf: (key: Key) => Value,
): Record<Key, Value> {
  return Object.fromEntries(keys.map((key) => [key, valueOf(key)])) as Record<
    Key,
    Value
  >;
}

export const byIdOf = <Item extends { id: string }>(
  items: readonly Item[],
): Map<string, Item> => new Map(items.map((item) => [item.id, item]));

export function reachedFrom(
  next: ReadonlyMap<string, readonly string[]>,
  start: string,
): string[] {
  const reached = [start];
  for (const each of reached)
    for (const one of next.get(each) ?? [])
      if (!reached.includes(one)) reached.push(one);
  return reached;
}
