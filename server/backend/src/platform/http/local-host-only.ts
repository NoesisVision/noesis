import { createMiddleware } from 'hono/factory';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function localHostOnly() {
  return createMiddleware(async (c, next) => {
    if (!LOCAL_HOSTS.has(new URL(c.req.url).hostname)) {
      return c.text('Forbidden', 403);
    }
    await next();
  });
}
