import { createContext, type ReactNode, useContext } from 'react';
import '@xyflow/react/dist/base.css';

export interface Reading {
  selected: ReadonlySet<string>;
  clear: ReadonlySet<string> | null;
  related: ReadonlySet<string>;
  path: ReadonlySet<string>;
  lines?: ReadonlySet<string>;
  marked?: ReadonlySet<string>;
  onClick: (id: string, adding: boolean) => void;
  onOpen?: (id: string) => void;
  onClose?: (id: string) => void;
}

export const ReadingContext = createContext<Reading>({
  selected: new Set(),
  clear: null,
  related: new Set(),
  path: new Set(),
  onClick: () => {},
});

export function useBoxState(id: string) {
  const { selected, clear, related, path, marked, onClick, onOpen, onClose } =
    useContext(ReadingContext);
  return {
    state: selected.has(id)
      ? ('selected' as const)
      : path.has(id)
        ? ('path' as const)
        : related.has(id) || (clear === null && marked?.has(id) === true)
          ? ('related' as const)
          : undefined,
    dimmed: clear !== null && !clear.has(id),
    onClick,
    onOpen,
    onClose,
  };
}

export const pressed = (event: { ctrlKey: boolean; metaKey: boolean }) =>
  event.ctrlKey || event.metaKey;

export interface CanvasElement {
  icon: ReactNode;
  tip: string;
  kind: string;
  change?: 'added' | 'modified' | 'removed';
}

export const CanvasElementContext = createContext<
  (id: string) => CanvasElement | undefined
>(() => undefined);

export const useCanvasElement = (id: string) =>
  useContext(CanvasElementContext)(id);
