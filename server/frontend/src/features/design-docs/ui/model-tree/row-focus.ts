function rowsAround(row: HTMLElement): HTMLElement[] {
  const root = row.closest('[role="tree"]');
  return root === null
    ? [row]
    : [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')];
}

export function focusSibling(row: HTMLElement, step: number): void {
  const rows = rowsAround(row);
  rows[rows.indexOf(row) + step]?.focus();
}

export function focusEdge(row: HTMLElement, edge: 'first' | 'last'): void {
  const rows = rowsAround(row);
  (edge === 'first' ? rows[0] : rows.at(-1))?.focus();
}

export function focusParent(row: HTMLElement): void {
  row.parentElement?.closest<HTMLElement>('[role="treeitem"]')?.focus();
}
