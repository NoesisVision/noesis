import { createContext, type ReactNode, useContext } from 'react';
import '@xyflow/react/dist/base.css';

/*
 * Where each box stands to the selection or the step being played, as the
 * canvas tells its boxes.
 */

export interface Reading {
  selected: ReadonlySet<string>;
  /** What stays clear while something is in hand; none with nothing in hand. */
  clear: ReadonlySet<string> | null;
  related: ReadonlySet<string>;
  path: ReadonlySet<string>;
  /** The lines drawn over the rest while a step plays; none otherwise. */
  lines?: ReadonlySet<string>;
  /** What the diagram is read for, ringed as related while nothing is in hand. */
  marked?: ReadonlySet<string>;
  onClick: (id: string, adding: boolean) => void;
  /** Shows what a fold leaves out. */
  onOpen?: (id: string) => void;
  /** Folds away again the calls a marking of folded calls is over. */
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

/**
 * What a box or line that stands for an element of the app's model shows of
 * it: a box its kind's icon before its name, and either the element's
 * tooltip on a rest.
 */
export interface CanvasElement {
  /** Drawn on a box; a line has none. */
  icon: ReactNode;
  /** The element, as the canvas's tooltip names it (`data-element-tip`). */
  tip: string;
  /** Its kind, in a word. */
  kind: string;
}

/** The element a box or line stands for, if any, by its id. */
export const CanvasElementContext = createContext<
  (id: string) => CanvasElement | undefined
>(() => undefined);

export const useCanvasElement = (id: string) =>
  useContext(CanvasElementContext)(id);
