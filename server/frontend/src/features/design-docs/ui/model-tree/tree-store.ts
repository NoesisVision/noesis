import { createContext, useContext, useSyncExternalStore } from 'react';
import type { OutlineChange, OutlineNode } from './model-outline.ts';
import type { SelectSource } from './use-model-tree.ts';

export interface TreeActions {
  readonly select: (path: string, source: SelectSource) => void;
  readonly toggle: (path: string) => void;
  readonly expand: (path: string) => void;
  readonly collapse: (path: string) => void;
  readonly dragStart: (path: string) => void;
  readonly dragOver: (path: string) => boolean;
  readonly drop: (path: string) => void;
  readonly dragEnd: () => void;
  readonly flip: (path: string) => void;
}

export interface TreeSnapshot {
  readonly selected: string | null;
  readonly ancestry: ReadonlySet<string>;
  readonly focusPath: string | null;
  readonly isExpanded: (path: string) => boolean;
  readonly childrenOf: (path: string) => readonly OutlineNode[];
  readonly tokens: readonly string[];
  readonly matched: ReadonlySet<string> | null;
  readonly rowIds: ReadonlyMap<string, string>;
  readonly colours: Readonly<Record<OutlineChange, string | undefined>>;
  readonly canDrag: (path: string) => boolean;
  readonly dropPath: string | null;
  readonly toggledOn: (path: string) => boolean | 'mixed' | null;
  readonly isInactive: (path: string) => boolean;
  readonly inactiveNote: string;
  readonly isNoted: (path: string) => boolean;
  readonly note: string;
}

export interface TreeStore {
  readonly get: () => TreeSnapshot;
  readonly set: (next: TreeSnapshot) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createTreeStore(initial: TreeSnapshot): TreeStore {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (next) => {
      if (next === current) return;
      current = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const TreeStoreContext = createContext<TreeStore | null>(null);

export const TreeActionsContext = createContext<TreeActions | null>(null);

export function useTreeActions(): TreeActions {
  const actions = useContext(TreeActionsContext);
  if (actions === null) throw new Error('A tree row outside of a ModelTree');
  return actions;
}

export function useTreeState<T>(select: (snapshot: TreeSnapshot) => T): T {
  const store = useContext(TreeStoreContext);
  if (store === null) throw new Error('A tree row outside of a ModelTree');
  const read = () => select(store.get());
  return useSyncExternalStore(store.subscribe, read, read);
}
