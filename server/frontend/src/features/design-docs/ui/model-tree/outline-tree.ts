import type { OutlineKind, OutlineNode } from './model-outline.ts';

export interface OutlineTree {
  readonly nodes: readonly OutlineNode[];
  readonly byPath: ReadonlyMap<string, OutlineNode>;
  readonly roots: readonly OutlineNode[];
  readonly childrenOf: (path: string) => readonly OutlineNode[];
  readonly ancestryOf: (path: string) => readonly string[];
}

const NONE: readonly OutlineNode[] = [];
export const EXCLUDED_KINDS: readonly OutlineKind[] = [
  'property',
  'scenario',
  'rule',
];

export const NO_KINDS: readonly OutlineKind[] = [];

export function outlineTree(
  nodes: readonly OutlineNode[],
  excludeKinds: readonly OutlineKind[] = EXCLUDED_KINDS,
): OutlineTree {
  const targetNodes = nodes.filter((node) => !excludeKinds.includes(node.kind));
  const byPath = new Map(targetNodes.map((node) => [node.path, node]));

  const children = new Map<string, OutlineNode[]>();
  const roots: OutlineNode[] = [];

  for (const node of targetNodes) {
    if (node.parentPath === null) {
      roots.push(node);
      continue;
    }
    if (!byPath.has(node.parentPath)) continue;
    const siblings = children.get(node.parentPath);
    if (siblings) siblings.push(node);
    else children.set(node.parentPath, [node]);
  }

  return {
    nodes: targetNodes,
    byPath,
    roots,
    childrenOf: (path) => children.get(path) ?? NONE,
    ancestryOf: (path) => {
      const line: string[] = [];
      for (
        let node = byPath.get(path);
        node !== undefined;
        node =
          node.parentPath === null ? undefined : byPath.get(node.parentPath)
      ) {
        line.unshift(node.path);
      }
      return line;
    },
  };
}
