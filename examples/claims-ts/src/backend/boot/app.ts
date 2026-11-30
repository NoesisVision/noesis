import { Hono } from 'hono';
import { type ApiDeps, createApi } from '#backend/adapters/in/api/api.ts';

/** The backend as one HTTP application: the API under `/api`. */
export function createApp(deps: ApiDeps) {
  return new Hono().route('/api', createApi(deps));
}

export type App = ReturnType<typeof createApp>;
