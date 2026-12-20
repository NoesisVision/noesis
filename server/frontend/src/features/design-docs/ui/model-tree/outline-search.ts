import { kindInProseOf } from '#/shared/model/element-words.ts';
import type { OutlineNode } from './model-outline.ts';
import type { OutlineTree } from './outline-tree.ts';

export interface OutlineSearch {
  readonly tokens: readonly string[];
  readonly active: boolean;
  readonly matched: ReadonlySet<string>;
  readonly visible: ReadonlySet<string> | null;
  readonly opened: ReadonlySet<string>;
}

const NOTHING: ReadonlySet<string> = new Set();

const QUIET: OutlineSearch = {
  tokens: [],
  active: false,
  matched: NOTHING,
  visible: null,
  opened: NOTHING,
};

const plainly = (text: string) =>
  text.toLowerCase().replaceAll('_', ' ').replaceAll(/\s+/gu, ' ').trim();

export function searchTokens(query: string): string[] {
  const plain = plainly(query);
  return plain === '' ? [] : plain.split(' ');
}

const NAMED_BY_KIND = ['actor', 'manual_process'] as const;

const typeOf = ({ kind, patternLabel }: OutlineNode) => {
  const byKind = NAMED_BY_KIND.find((each) => each === kind);
  return patternLabel ?? (byKind === undefined ? '' : kindInProseOf(byKind));
};

const haystackOf = (node: OutlineNode) =>
  plainly(`${node.name} ${typeOf(node)}`);

const rowMatches = (tokens: readonly string[], node: OutlineNode): boolean => {
  const haystack = haystackOf(node);
  return tokens.every((token) => haystack.includes(token));
};

export function searchOutline(tree: OutlineTree, query: string): OutlineSearch {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return QUIET;

  const matched = new Set<string>();
  for (const node of tree.nodes) {
    if (rowMatches(tokens, node)) matched.add(node.path);
  }

  const visible = new Set(matched);
  const opened = new Set<string>();
  for (const path of matched) {
    for (const ancestor of tree.ancestryOf(path)) {
      if (ancestor === path) break;
      visible.add(ancestor);
      opened.add(ancestor);
    }
  }

  const beneath = new Set<string>();
  for (const node of tree.nodes) {
    const parent = node.parentPath;
    if (parent === null) continue;
    if (matched.has(parent) || beneath.has(parent)) {
      beneath.add(node.path);
      visible.add(node.path);
    }
  }

  return { tokens, active: true, matched, visible, opened };
}
