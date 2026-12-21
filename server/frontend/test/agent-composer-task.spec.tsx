import { describe, expect, it } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import { AgentComposer } from '../src/features/agent/ui/agent-composer';
import { explorationPlace } from '../src/features/system-model/exploration-place';
import { MantineProvider } from '../src/shared/design-system/provider';

const at = '2026-11-05T10:00:00.000Z';

function session(setUp: boolean): AgentSession {
  return {
    mode: 'own',
    status: 'idle',
    sessionId: null,
    hint: null,
    joinCommand: null,
    entries: setUp
      ? [
          {
            id: '1',
            at,
            kind: 'user',
            text: 'Set up scanning for this project.',
            attachments: [],
            task: { kind: 'setup', stack: 'java' },
            starts: true,
          },
        ]
      : [],
  };
}

async function composerOnAChange(
  setUp: boolean,
  scanning: 'ready' | 'missing',
): Promise<string> {
  const client = new QueryClient();
  client.setQueryData(['agent'], session(setUp));
  client.setQueryData(['project'], { name: 'qdoc', scanning });
  const root = createRootRoute();
  const change = createRoute({
    getParentRoute: () => root,
    path: '/changes/$changeId',
    component: () => (
      <AgentComposer layout="card" busy={false} disabled={false} />
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([change]),
    history: createMemoryHistory({
      initialEntries: ['/changes/2026-10-02-create-a-qdoc'],
    }),
  });
  await router.load();
  return renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </MantineProvider>,
  );
}

describe('the composer on an exploration', () => {
  it('makes views there, about the view that is open', async () => {
    explorationPlace.set({
      shelf: {
        changeId: '2026-10-02-create-a-qdoc',
        docId: '2026-10-02-create-a-qdoc',
      },
      open: { id: 'view|1', name: 'Orders' },
    });
    try {
      const html = await composerOnAChange(false, 'ready');
      expect(html).toContain('What should a view show?');
      expect(html).toContain('Making views');
      expect(html).toContain('Orders');
    } finally {
      explorationPlace.set(null);
    }
  });
});

describe('the composer on a change', () => {
  it('goes on with a setup that is not finished, rather than designing', async () => {
    const html = await composerOnAChange(true, 'missing');
    expect(html).toContain('Anything the setup should know?');
    expect(html).toContain('Setting up Java scanning');
  });

  it('designs once scanning is ready, or when no setup was asked for', async () => {
    for (const html of [
      await composerOnAChange(true, 'ready'),
      await composerOnAChange(false, 'missing'),
    ]) {
      expect(html).toContain('What should the design cover?');
      expect(html).not.toContain('Anything the setup should know?');
    }
  });
});
