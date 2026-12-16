import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { OutlineKind, OutlineNode } from './model-outline.ts';
import {
  closeIn,
  closeToMatches,
  defaultExpansion,
  expandablePaths,
  openEverything,
  openIn,
  type SearchShape,
  shapeWithWayDown,
  UNTOUCHED,
  withWayDown,
} from './outline-expansion.ts';
import { type ExpansionMemory, FORGETFUL } from './outline-memory.ts';
import { type OutlineSearch, searchOutline } from './outline-search.ts';
import {
  EXCLUDED_KINDS,
  type OutlineTree,
  outlineTree,
} from './outline-tree.ts';

export type SelectSource = 'tree' | 'detail' | 'init';

export interface ModelTreeController {
  readonly tree: OutlineTree;
  readonly selected: string | null;
  readonly selectedNode: OutlineNode | null;
  readonly query: string;
  readonly search: OutlineSearch;
  readonly ask: (query: string) => void;
  readonly isExpanded: (path: string) => boolean;
  readonly isVisible: (path: string) => boolean;
  readonly select: (path: string, source: SelectSource) => void;
  readonly toggle: (path: string) => void;
  readonly expand: (path: string) => void;
  readonly collapse: (path: string) => void;
  readonly expandAll: () => void;
  readonly collapseAll: () => void;
}

export interface ModelTreeState {
  readonly selected: string | null;
  readonly onSelect: (path: string, source: SelectSource) => void;
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly memory?: ExpansionMemory;
  readonly excludeKinds?: readonly OutlineKind[];
  readonly opensAtTop?: boolean;
  readonly opensOn?: (tree: OutlineTree) => Set<string>;
}

export function useModelTree(
  nodes: readonly OutlineNode[],
  state: ModelTreeState,
): ModelTreeController {
  const {
    selected: addressed,
    onSelect,
    query,
    onQuery,
    memory = FORGETFUL,
    excludeKinds = EXCLUDED_KINDS,
    opensAtTop = true,
    opensOn = defaultExpansion,
  } = state;
  const tree = useMemo(
    () => outlineTree(nodes, excludeKinds),
    [nodes, excludeKinds],
  );
  const selected = useMemo(() => {
    if (addressed !== null && tree.byPath.has(addressed)) return addressed;
    return opensAtTop ? (tree.nodes[0]?.path ?? null) : null;
  }, [tree, addressed, opensAtTop]);
  const opened = useRef(false);
  useEffect(() => {
    if (!opensAtTop || opened.current || selected === null) return;
    opened.current = true;
    onSelect(selected, 'init');
  }, [opensAtTop, selected, onSelect]);
  const [expanded, setExpanded] = useState(() => {
    const shape = memory.recall() ?? opensOn(tree);
    return selected === null ? shape : withWayDown(shape, tree, selected);
  });
  const [shape, setShape] = useState<SearchShape>(UNTOUCHED);

  const keep = useCallback(
    (paths: Set<string>) => {
      memory.remember(paths);
      return paths;
    },
    [memory],
  );

  const searched = useDeferredValue(query);
  const search = useMemo(() => searchOutline(tree, searched), [tree, searched]);

  const isExpanded = useCallback(
    (path: string) => {
      if (!search.active) return expanded.has(path);
      if (shape.closed.has(path)) return false;
      return search.opened.has(path) || shape.opened.has(path);
    },
    [search, shape, expanded],
  );

  const isVisible = useCallback(
    (path: string) => search.visible === null || search.visible.has(path),
    [search],
  );

  const setOpen = useCallback(
    (path: string, open: boolean) => {
      if (search.active) {
        setShape((current) =>
          open ? openIn(current, path) : closeIn(current, path),
        );
        return;
      }
      setExpanded((current) => {
        if (current.has(path) === open) return current;
        const next = new Set(current);
        if (open) next.add(path);
        else next.delete(path);
        return keep(next);
      });
    },
    [search.active, keep],
  );

  const expand = useCallback((path: string) => setOpen(path, true), [setOpen]);
  const collapse = useCallback(
    (path: string) => setOpen(path, false),
    [setOpen],
  );

  const expandAll = useCallback(() => {
    if (search.active) setShape(openEverything(tree, search));
    else setExpanded(keep(expandablePaths(tree)));
  }, [tree, search, keep]);

  const collapseAll = useCallback(() => {
    if (search.active) setShape(closeToMatches(tree, search));
    else setExpanded(keep(new Set()));
  }, [tree, search, keep]);

  const ask = useCallback(
    (next: string) => {
      onQuery(next);
      if (!searchIsOver(query, next)) return;
      setShape(UNTOUCHED);
      setExpanded((current) =>
        selected === null
          ? current
          : keep(withWayDown(current, tree, selected)),
      );
    },
    [query, selected, tree, onQuery, keep],
  );

  const select = useCallback(
    (path: string, source: SelectSource) => {
      if (source !== 'tree') {
        if (search.active)
          setShape((current) => shapeWithWayDown(current, tree, path));
        else
          setExpanded((current) => {
            const next = withWayDown(current, tree, path);
            return next === current ? current : keep(next);
          });
      }
      onSelect(path, source);
    },
    [search.active, tree, keep, onSelect],
  );

  const toggle = useCallback(
    (path: string) => {
      if (tree.childrenOf(path).length > 0) setOpen(path, !isExpanded(path));
    },
    [tree, setOpen, isExpanded],
  );

  return {
    tree,
    selected,
    selectedNode:
      selected === null ? null : (tree.byPath.get(selected) ?? null),
    query,
    search,
    ask,
    isExpanded,
    isVisible,
    select,
    toggle,
    expand,
    collapse,
    expandAll,
    collapseAll,
  };
}

const searchIsOver = (was: string, now: string) =>
  was.trim() !== '' && now.trim() === '';
