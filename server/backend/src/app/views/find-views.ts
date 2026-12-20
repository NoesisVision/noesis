import type { Handler } from '#backend/app/handler';
import type { Views, ViewsShelf } from './views';
import type { ViewsRepository } from './views.repository';

export type FindViewsHandler = Handler<ViewsShelf, Views>;

export function findViewsHandler(views: ViewsRepository): FindViewsHandler {
  return { handle: (shelf) => views.get(shelf) };
}
