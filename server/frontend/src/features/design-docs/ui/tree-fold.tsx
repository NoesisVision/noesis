import { createContext, type RefObject, useContext } from 'react';

export interface TreeFold {
  hide: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
  shortcut: string;
}

export const TreeFoldContext = createContext<TreeFold | null>(null);

export const useTreeFold = () => useContext(TreeFoldContext);

export const TREE_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform)
    ? '⌘\\'
    : 'Ctrl+\\';

export const isTreeShortcut = (event: KeyboardEvent) =>
  event.key === '\\' &&
  (event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  !event.shiftKey;
