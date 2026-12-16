import { Hono } from 'hono';

export function createInternalApp() {
  return new Hono().get('/health', (c) => c.json({ status: 'ok' as const }));
}
