import { Hono } from 'hono';
import { stream } from 'hono/streaming';
import {
  AskViewAgent,
  type AskViewAgentHandler,
  type ViewAgentEvent,
} from '#backend/app/views/ask-view-agent';
import type { FindViewsHandler } from '#backend/app/views/find-views';
import type { SaveViewsHandler } from '#backend/app/views/save-views';
import { DesignDocShelf, Views } from '#backend/app/views/views';
import { serverLogger } from '#backend/platform/logging/server-logger';
import { jsonBody, workingFileLimit } from '../json-body';
import { routeParams } from '../route-params';

const log = serverLogger('ui', 'views');

const KEEP_ALIVE_MS = 5000;

export interface ViewsDeps {
  findViews: FindViewsHandler;
  saveViews: SaveViewsHandler;
  askViewAgent: AskViewAgentHandler;
}

export function createViewsApp(deps: ViewsDeps) {
  const { findViews, saveViews, askViewAgent } = deps;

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
    )

    .post('/agent', workingFileLimit, jsonBody(AskViewAgent), async (c) => {
      const asking = new AbortController();
      const events = await askViewAgent.handle({
        ...c.req.valid('json'),
        signal: asking.signal,
      });
      c.header('Content-Type', 'application/x-ndjson');
      return stream(
        c,
        async (lines) => {
          lines.onAbort(() => asking.abort());
          const keepAlive = setInterval(
            () => void lines.write('\n'),
            KEEP_ALIVE_MS,
          );
          try {
            for await (const event of events)
              await lines.write(`${JSON.stringify(event)}\n`);
          } finally {
            clearInterval(keepAlive);
          }
        },
        async (error, lines) => {
          log.error('the view agent failed: {error}', { error: String(error) });
          const failed: ViewAgentEvent = {
            kind: 'failed',
            reason: 'stopped_working',
          };
          await lines.write(`${JSON.stringify(failed)}\n`);
        },
      );
    });
}
