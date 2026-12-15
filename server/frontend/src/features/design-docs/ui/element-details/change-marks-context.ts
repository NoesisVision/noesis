import { createContext, useContext } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';

export const ChangeMarksContext = createContext(true);

export const useChangeMarks = () => useContext(ChangeMarksContext);

export const OwnerChangeContext = createContext<OutlineChange>('unchanged');

export const useMarksPart = (change: OutlineChange): boolean => {
  const marked = useChangeMarks();
  const owner = useContext(OwnerChangeContext);
  return (
    marked && change !== 'unchanged' && owner !== 'added' && owner !== 'removed'
  );
};
