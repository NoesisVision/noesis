import type { Views, ViewsShelf } from './views';

export interface ViewsRepository {
  get(shelf: ViewsShelf): Promise<Views>;
  save(shelf: ViewsShelf, views: Views): Promise<void>;
}
