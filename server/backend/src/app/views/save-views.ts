import type { Handler } from '#backend/app/handler';
import type { Views, ViewsShelf } from './views';
import type { ViewsRepository } from './views.repository';

export type SaveViewsHandler = Handler<
  { shelf: ViewsShelf; views: Views },
  Views
>;

export function saveViewsHandler(views: ViewsRepository): SaveViewsHandler {
  return {
    async handle({ shelf, views: kept }) {
      await views.save(shelf, kept);
      return kept;
    },
  };
}
