import type { OutlineSearch } from './outline-search.ts';
import type { OutlineTree } from './outline-tree.ts';

export interface SearchShape {
  readonly opened: ReadonlySet<string>;
  readonly closed: ReadonlySet<string>;
}

export const UNTOUCHED: SearchShape = { opened: new Set(), closed: new Set() };

export function expandablePaths(tree: OutlineTree): Set<string> {
  return new Set(
    tree.nodes
      .filter((node) => tree.childrenOf(node.path).length > 0)
      .map((node) => node.path),
  );
}

export function defaultExpansion(tree: OutlineTree): Set<string> {
  return new Set(
    tree.nodes
      .filter(
        (node) =>
          node.kind === 'module' && tree.childrenOf(node.path).length > 0,
      )
      .map((node) => node.path),
  );
}

export function openablePaths(
  tree: OutlineTree,
  search: OutlineSearch,
): Set<string> {
  const shown = (path: string) =>
    search.visible === null || search.visible.has(path);
  return new Set(
    tree.nodes
      .filter(
        (node) =>
          shown(node.path) &&
          tree.childrenOf(node.path).some((child) => shown(child.path)),
      )
      .map((node) => node.path),
  );
}

export function openEverything(
  tree: OutlineTree,
  search: OutlineSearch,
): SearchShape {
  return { opened: openablePaths(tree, search), closed: new Set() };
}

export function closeToMatches(
  tree: OutlineTree,
  search: OutlineSearch,
): SearchShape {
  return {
    opened: new Set(),
    closed: new Set(
      [...search.matched].filter((path) => tree.childrenOf(path).length > 0),
    ),
  };
}

export function withWayDown(
  open: Set<string>,
  tree: OutlineTree,
  path: string,
): Set<string> {
  const ancestors = tree.ancestryOf(path).slice(0, -1);
  if (ancestors.every((ancestor) => open.has(ancestor))) return open;
  const next = new Set(open);
  for (const ancestor of ancestors) next.add(ancestor);
  return next;
}

export function shapeWithWayDown(
  shape: SearchShape,
  tree: OutlineTree,
  path: string,
): SearchShape {
  return tree
    .ancestryOf(path)
    .slice(0, -1)
    .reduce((current, ancestor) => openIn(current, ancestor), shape);
}

export function openIn(shape: SearchShape, path: string): SearchShape {
  return {
    opened: new Set(shape.opened).add(path),
    closed: without(shape.closed, path),
  };
}

export function closeIn(shape: SearchShape, path: string): SearchShape {
  return {
    opened: without(shape.opened, path),
    closed: new Set(shape.closed).add(path),
  };
}

function without(paths: ReadonlySet<string>, path: string): Set<string> {
  const next = new Set(paths);
  next.delete(path);
  return next;
}
