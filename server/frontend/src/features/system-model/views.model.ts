import type { View, Views } from '#backend/app/views/views.ts';
import type { Slice } from './exploration-slices.ts';

export const NO_VIEWS: Views = { views: [], names: {} };

export const VIEW_NAME_LENGTH = 40;

export const newView = (
  name: string,
  by: View['by'],
  holds: string[] = [],
): View => ({
  id: `view|${crypto.randomUUID()}`,
  name,
  by,
  holds,
  places: {},
});

export function freeName(wanted: string, slices: readonly Slice[]): string {
  const taken = new Set(slices.map(({ name }) => name.toLowerCase()));
  let name = wanted;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${wanted} ${n}`;
  return name;
}

export const withView = (now: Views, view: View, at?: number): Views => ({
  ...now,
  views: now.views.toSpliced(at ?? now.views.length, 0, view),
});

const without = <T>(record: Record<string, T>, id: string) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));

export const withoutView = (now: Views, id: string): Views => ({
  ...now,
  views: now.views.filter((view) => view.id !== id),
});

export const withChangedView = (
  now: Views,
  id: string,
  change: Partial<Pick<View, 'name' | 'holds' | 'places'>>,
): Views => ({
  ...now,
  views: now.views.map((view) =>
    view.id === id ? { ...view, ...change } : view,
  ),
});

export const renamed = (now: Views, slice: Slice, name: string): Views => {
  if (slice.kind === 'view') return withChangedView(now, slice.id, { name });
  return {
    ...now,
    names:
      name === slice.modelName
        ? without(now.names, slice.id)
        : { ...now.names, [slice.id]: name },
  };
};

export function withViewBack(now: Views, was: Views, id: string): Views {
  const at = was.views.findIndex((view) => view.id === id);
  const view = was.views[at];
  return view === undefined ? now : withView(now, view, at);
}

export function holdsExactly(
  { views }: Views,
  id: string,
  elements: readonly string[],
): boolean {
  const held = new Set(views.find((view) => view.id === id)?.holds);
  return (
    held.size === elements.length && elements.every((each) => held.has(each))
  );
}
