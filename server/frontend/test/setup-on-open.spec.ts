import { afterAll, afterEach, expect, it, spyOn } from 'bun:test';
import { createMemoryHistory, isRedirect } from '@tanstack/react-router';
import { setupAsked } from '../src/features/project/project.model';
import { getRouter } from '../src/router';
import { Route } from '../src/routes/_shell/index';
import { getContext } from '../src/shared/query/query-client';

const fetchSpy = spyOn(globalThis, 'fetch');
afterEach(() => fetchSpy.mockReset());
afterAll(() => fetchSpy.mockRestore());

const change = {
  id: '2026-01-01-scheduling',
  name: 'Scheduling',
  key: 'NOE-1',
  type: 'feature',
  status: 'design',
};

it('keeps the setup asked for when the project opens on its last change', async () => {
  fetchSpy.mockImplementation((() =>
    Promise.resolve(
      Response.json({ changes: [change] }),
    )) as unknown as typeof fetch);
  const context = getContext();
  const router = getRouter(context);
  router.update({
    context,
    history: createMemoryHistory({ initialEntries: ['/?setup=java'] }),
  });
  const beforeLoad = Route.options.beforeLoad as unknown as (match: {
    context: typeof context;
  }) => Promise<unknown>;
  const thrown = await beforeLoad({ context }).catch((error: unknown) => error);
  if (!isRedirect(thrown)) throw new Error('the index did not redirect');
  const target = router.buildLocation(thrown.options as never);
  expect(target.pathname).toBe(`/changes/${change.id}`);
  expect(setupAsked(target.searchStr)).toBe('java');
});
