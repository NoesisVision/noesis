import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { recordOf } from '#/shared/collections.ts';
import type { OutlineChange, OutlineNode } from './model-outline.ts';
import { CHANGE_COLOUR } from './outline-change.ts';
import { TreeItem } from './tree-item.tsx';
import {
  createTreeStore,
  type TreeActions,
  TreeActionsContext,
  type TreeSnapshot,
  TreeStoreContext,
} from './tree-store.ts';
import { useChangeColour } from './use-change-colour.ts';
import type { ModelTreeController } from './use-model-tree.ts';
import treeClasses from '#/shared/ui/tree/tree.module.css';

export interface ModelTreeProps {
  controller: ModelTreeController;
  label: string;
  moving?: TreeMoving;
  toggling?: TreeToggling;
  inactive?: TreeInactive;
  noted?: TreeNote;
}

export interface TreeNote {
  is: (node: OutlineNode) => boolean;
  note: string;
}

export interface TreeInactive {
  is: (node: OutlineNode) => boolean;
  note: string;
}

export type Ticked = boolean | 'mixed';

export interface TreeToggling {
  isOn: (node: OutlineNode) => Ticked | null;
  onToggle: (node: OutlineNode) => void;
}

export interface TreeMoving {
  canMove: (node: OutlineNode) => boolean;
  canDrop: (node: OutlineNode, onto: OutlineNode) => boolean;
  onDrop: (node: OutlineNode, onto: OutlineNode) => void;
}

const NEVER = () => false;
const NO_TOGGLE = () => null;

const CHANGES = Object.keys(CHANGE_COLOUR) as OutlineChange[];
const NONE: readonly OutlineNode[] = [];

export function ModelTree({
  controller,
  label,
  moving,
  toggling,
  inactive,
  noted,
}: ModelTreeProps) {
  const baseId = useId();
  const { tree, selected, search, isExpanded } = controller;

  const latest = useRef({ controller, moving, toggling });
  useLayoutEffect(() => {
    latest.current = { controller, moving, toggling };
  });
  const dragged = useRef<string | null>(null);
  const [dropPath, setDropPath] = useState<string | null>(null);
  const actions = useMemo<TreeActions>(() => {
    const draggedOnto = (path: string): [OutlineNode, OutlineNode] | null => {
      const { tree: now } = latest.current.controller;
      const node =
        dragged.current === null ? undefined : now.byPath.get(dragged.current);
      const onto = now.byPath.get(path);
      return node === undefined || onto === undefined ? null : [node, onto];
    };
    return {
      select: (path, source) => latest.current.controller.select(path, source),
      toggle: (path) => latest.current.controller.toggle(path),
      expand: (path) => latest.current.controller.expand(path),
      collapse: (path) => latest.current.controller.collapse(path),
      dragStart: (path) => {
        dragged.current = path;
      },
      dragOver: (path) => {
        const pair = draggedOnto(path);
        const allowed =
          pair !== null && (latest.current.moving?.canDrop(...pair) ?? false);
        setDropPath(allowed ? path : null);
        return allowed;
      },
      drop: (path) => {
        const pair = draggedOnto(path);
        if (pair !== null && latest.current.moving?.canDrop(...pair))
          latest.current.moving.onDrop(...pair);
        dragged.current = null;
        setDropPath(null);
      },
      dragEnd: () => {
        dragged.current = null;
        setDropPath(null);
      },
      flip: (path) => {
        const node = latest.current.controller.tree.byPath.get(path);
        if (node !== undefined) latest.current.toggling?.onToggle(node);
      },
    };
  }, []);

  const rowIds = useMemo(
    () =>
      new Map(
        tree.nodes.map((node, index) => [node.path, `${baseId}-${index}`]),
      ),
    [tree, baseId],
  );
  const ancestry = useMemo(
    () => new Set(selected === null ? [] : tree.ancestryOf(selected)),
    [tree, selected],
  );
  const childrenOf = useMemo(() => {
    const { visible } = search;
    if (visible === null) return tree.childrenOf;
    const kept = new Map<string, readonly OutlineNode[]>();
    return (path: string) => {
      let children = kept.get(path);
      if (children === undefined) {
        const shown = tree.childrenOf(path).filter((c) => visible.has(c.path));
        children = shown.length === 0 ? NONE : shown;
        kept.set(path, children);
      }
      return children;
    };
  }, [tree, search]);
  const changeColour = useChangeColour();
  const colours = useMemo(
    () => recordOf(CHANGES, (change) => changeColour(change)?.color),
    [changeColour],
  );

  const roots = useMemo(
    () =>
      search.visible === null
        ? tree.roots
        : tree.roots.filter((node) => search.visible?.has(node.path)),
    [tree, search],
  );
  const focusPath = selected ?? roots[0]?.path ?? null;

  const canDrag = useMemo(() => {
    if (moving === undefined) return NEVER;
    return (path: string) => {
      const node = tree.byPath.get(path);
      return node !== undefined && moving.canMove(node);
    };
  }, [tree, moving]);

  const toggledOn = useMemo(() => {
    if (toggling === undefined) return NO_TOGGLE;
    return (path: string) => {
      const node = tree.byPath.get(path);
      return node === undefined ? null : toggling.isOn(node);
    };
  }, [tree, toggling]);

  const isInactive = useMemo(() => {
    if (inactive === undefined) return NEVER;
    return (path: string) => {
      const node = tree.byPath.get(path);
      return node !== undefined && inactive.is(node);
    };
  }, [tree, inactive]);

  const inactiveNote = inactive?.note ?? '';

  const isNoted = useMemo(() => {
    if (noted === undefined) return NEVER;
    return (path: string) => {
      const node = tree.byPath.get(path);
      return node !== undefined && noted.is(node);
    };
  }, [tree, noted]);

  const note = noted?.note ?? '';

  const snapshot = useMemo<TreeSnapshot>(
    () => ({
      selected,
      ancestry,
      focusPath,
      isExpanded,
      childrenOf,
      tokens: search.tokens,
      matched: search.active ? search.matched : null,
      rowIds,
      colours,
      canDrag,
      dropPath,
      toggledOn,
      isInactive,
      inactiveNote,
      isNoted,
      note,
    }),
    [
      selected,
      ancestry,
      focusPath,
      isExpanded,
      childrenOf,
      search,
      rowIds,
      colours,
      canDrag,
      dropPath,
      toggledOn,
      isInactive,
      inactiveNote,
      isNoted,
      note,
    ],
  );
  const [store] = useState(() => createTreeStore(snapshot));
  useLayoutEffect(() => store.set(snapshot), [store, snapshot]);

  return (
    <TreeStoreContext value={store}>
      <TreeActionsContext value={actions}>
        <ul role="tree" aria-label={label} className={treeClasses.tree}>
          {roots.map((node) => (
            <TreeItem key={node.path} node={node} />
          ))}
        </ul>
      </TreeActionsContext>
    </TreeStoreContext>
  );
}
