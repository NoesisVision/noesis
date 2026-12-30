import { modelWordOf } from '#/shared/ui/title-case.ts';
import type { BuildingBlockKind } from '#backend/app/system-model/system-model.ts';

const OUTLINE_KINDS = [
  'module',
  'actor',
  'manual_process',
  'building_block',
  'behavior',
  'property',
  'rule',
  'scenario',
  'group',
  'problem',
  'decision',
  'check',
] as const;
export type OutlineKind = (typeof OUTLINE_KINDS)[number];

const OUTLINE_CHANGES = ['added', 'modified', 'removed', 'unchanged'] as const;
export type OutlineChange = (typeof OUTLINE_CHANGES)[number];

export interface OutlineNode {
  path: string;
  parentPath: string | null;
  elementId: string | null;
  kind: OutlineKind;
  name: string;
  depth: number;
  change: OutlineChange;
  pattern: string | null;
  patternLabel: string | null;
  hasDiagram: boolean;
}

export const BARE_ROW = {
  elementId: null,
  depth: 0,
  change: 'unchanged',
  pattern: null,
  patternLabel: null,
  hasDiagram: false,
} as const satisfies Partial<OutlineNode>;

export const BUILDING_BLOCK_READING_ORDER = [
  'in_adapter',
  'application_service',
  'domain_service',
  'repository',
  'factory',
  'gateway',
  'provider',
  'publisher',
  'out_adapter',
  'technical_service',
  'aggregate',
  'entity',
  'value_object',
  'command',
  'query',
  'event',
  'dto',
] as const satisfies readonly BuildingBlockKind[];

const KIND_ORDER: readonly OutlineKind[] = OUTLINE_KINDS;

const UNPLACED = Number.MAX_SAFE_INTEGER;

const indexIn = (order: readonly string[], value: string | null): number => {
  const index = value === null ? -1 : order.indexOf(value);
  return index === -1 ? UNPLACED : index;
};

export function patternLabelOf(pattern: string | null): string | null {
  return pattern === null ? null : modelWordOf(pattern);
}

const MERMAID_FENCE = /^ {0,3}(?:`{3,}|~{3,})[^\n]*\bmermaid\b/mu;

export function drawsDiagram(text: string | null | undefined): boolean {
  return text ? MERMAID_FENCE.test(text) : false;
}

const readingRankOf = (node: OutlineNode): number =>
  node.kind === 'building_block'
    ? indexIn(BUILDING_BLOCK_READING_ORDER, node.pattern)
    : 0;

export function compareSiblings(a: OutlineNode, b: OutlineNode): number {
  return (
    indexIn(KIND_ORDER, a.kind) - indexIn(KIND_ORDER, b.kind) ||
    readingRankOf(a) - readingRankOf(b) ||
    a.name.localeCompare(b.name) ||
    a.path.localeCompare(b.path)
  );
}

export function inReadingOrder(nodes: Iterable<OutlineNode>): OutlineNode[] {
  const children = new Map<string | null, OutlineNode[]>();
  for (const node of nodes) {
    const siblings = children.get(node.parentPath);
    if (siblings) siblings.push(node);
    else children.set(node.parentPath, [node]);
  }
  for (const siblings of children.values()) siblings.sort(compareSiblings);

  const ordered: OutlineNode[] = [];
  const visit = (parentPath: string | null, depth: number) => {
    for (const node of children.get(parentPath) ?? []) {
      ordered.push({ ...node, depth });
      visit(node.path, depth + 1);
    }
  };
  visit(null, 0);
  return ordered;
}
