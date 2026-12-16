import { honoLogger } from '@logtape/hono';
import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import { createInternalApp } from '#backend/adapters/in/ui/internal.routes';
import { createUiApp, type UiDeps } from '#backend/adapters/in/ui/ui.routes';
import { localHostOnly } from '#backend/platform/http/local-host-only';

export function createApp(deps: UiDeps) {
  return new Hono()
    .use(
      honoLogger({
        category: ['noesis', 'server', 'http'],
        format: 'structured-common',
        context: true,
        skip: (c) => c.req.path === '/internal/health',
      }),
    )
    .use(localHostOnly())
    .use(csrf())
    .route('/ui', createUiApp(deps))
    .route('/internal', createInternalApp());
}
