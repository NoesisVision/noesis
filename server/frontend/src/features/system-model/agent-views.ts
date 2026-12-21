import type { Views } from '#backend/app/views/views.ts';

export interface AgentViewsChange {
  open: string | null;
  created: readonly string[];
  deleted: readonly string[];
  drawn: readonly { view: string; ids: readonly string[]; shown: boolean }[];
}

export function agentViewsChange(
  before: Views,
  after: Views,
): AgentViewsChange {
  const was = new Map(before.views.map((view) => [view.id, view]));
  const is = new Set(after.views.map(({ id }) => id));
  const drawn: AgentViewsChange['drawn'][number][] = [];
  for (const view of after.views) {
    const earlier = was.get(view.id);
    if (earlier === undefined) continue;
    const held = new Set(earlier.holds);
    const holds = new Set(view.holds);
    const added = view.holds.filter((id) => !held.has(id));
    const removed = earlier.holds.filter((id) => !holds.has(id));
    if (added.length > 0)
      drawn.push({ view: view.id, ids: added, shown: true });
    if (removed.length > 0)
      drawn.push({ view: view.id, ids: removed, shown: false });
  }
  const opened = after.opened;
  return {
    open:
      opened !== undefined && opened.at !== before.opened?.at
        ? opened.view
        : null,
    created: after.views.filter(({ id }) => !was.has(id)).map(({ id }) => id),
    deleted: before.views.filter(({ id }) => !is.has(id)).map(({ id }) => id),
    drawn,
  };
}

export const sameViews = (a: Views, b: Views): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

export function hasDrawn(
  held: readonly string[],
  drawn: readonly string[],
): boolean {
  if (held.length === 0) return true;
  const shown = new Set(drawn);
  return held.some((id) => shown.has(id));
}
