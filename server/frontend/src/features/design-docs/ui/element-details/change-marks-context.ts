import { createContext, useContext } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';

/**
 * Whether what the page reads is a change, whose parts say what it does to
 * them. A model read as it stands is no change: the scan's elements come in
 * as a design that adds them all, and none of that is to be marked.
 */
export const ChangeMarksContext = createContext(true);

export const useChangeMarks = () => useContext(ChangeMarksContext);

/**
 * What the design does to the element whose parts are read: one it adds or
 * removes whole says so once, so its slots are not each marked again.
 */
export const OwnerChangeContext = createContext<OutlineChange>('unchanged');

/** Whether a part the design does `change` to is marked so, inside its element. */
export const useMarksPart = (change: OutlineChange): boolean => {
  const marked = useChangeMarks();
  const owner = useContext(OwnerChangeContext);
  return (
    marked && change !== 'unchanged' && owner !== 'added' && owner !== 'removed'
  );
};
