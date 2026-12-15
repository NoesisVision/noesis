import { createContext, useContext } from 'react';

export interface ElementNavigation {
  has: (path: string) => boolean;
  select: (path: string) => void;
}

export const ElementNavigationContext = createContext<ElementNavigation>({
  has: () => false,
  select: () => {},
});

export const useElementNavigation = () => useContext(ElementNavigationContext);
