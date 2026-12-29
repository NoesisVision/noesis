import { createStore } from '#/shared/store.ts';
import type { ViewsShelf } from './views.api.ts';

export interface ExplorationPlace {
  shelf: ViewsShelf;
  open: { id: string; name: string } | null;
}

export const explorationPlace = createStore<ExplorationPlace | null>(null);
