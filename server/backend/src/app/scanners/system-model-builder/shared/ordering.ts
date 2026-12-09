export function byId(a: { id: string }, b: { id: string }): number {
  return byCodeUnit(a.id, b.id);
}

export function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
