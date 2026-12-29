import { Hono } from 'hono';
import type { FindViewsHandler } from '#backend/app/views/find-views';
import type { SaveViewsHandler } from '#backend/app/views/save-views';
import { DesignDocShelf, Views } from '#backend/app/views/views';
import { jsonBody, workingFileLimit } from '../json-body';
import { routeParams } from '../route-params';

export interface ViewsDeps {
  findViews: FindViewsHandler;
  saveViews: SaveViewsHandler;
}

export function createViewsApp(deps: ViewsDeps) {
  const { findViews, saveViews } = deps;

  return new Hono()
    .get('/', async (c) =>
      c.json({ views: await findViews.handle('system-model') }),
    )

    .put('/', workingFileLimit, jsonBody(Views), async (c) => {
      return c.json({
        views: await saveViews.handle({
          shelf: 'system-model',
          views: c.req.valid('json'),
        }),
      });
    })

    .get(
      '/design-docs/:changeId/:docId',
      routeParams(DesignDocShelf.shape),
      async (c) =>
        c.json({ views: await findViews.handle(c.req.valid('param')) }),
    )

    .put(
      '/design-docs/:changeId/:docId',
      routeParams(DesignDocShelf.shape),
      workingFileLimit,
      jsonBody(Views),
      async (c) => {
        return c.json({
          views: await saveViews.handle({
            shelf: c.req.valid('param'),
            views: c.req.valid('json'),
          }),
        });
      },
    );
}
