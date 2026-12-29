import { afterAll, afterEach, describe, expect, it, spyOn } from 'bun:test';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { stacksToOffer } from '../src/features/agent/agent.model';
import { getRouter } from '../src/router';
import { MantineProvider } from '../src/shared/design-system/provider';
import { getContext } from '../src/shared/query/query-client';

const fetchSpy = spyOn(globalThis, 'fetch');
afterEach(() => fetchSpy.mockReset());
afterAll(() => fetchSpy.mockRestore());

async function systemModelPage(scanning: 'ready' | 'missing') {
  fetchSpy.mockImplementation(
    (() => new Promise<Response>(() => {})) as unknown as typeof fetch,
  );
  const context = getContext();
  context.queryClient.setQueryData(['system-models', 'newest'], null);
  context.queryClient.setQueryData(['changes', 'with-entries'], []);
  context.queryClient.setQueryData(['project'], {
    name: 'qdoc',
    scanning,
    stack: 'java',
  });
  const router = getRouter(context);
  router.update({
    context,
    history: createMemoryHistory({ initialEntries: ['/system-model'] }),
  });
  await router.load();
  return renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={context.queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>,
  );
}

describe('the system model of a project whose scanning is not set up', () => {
  it('offers to set scanning up instead of a scan that would fail', async () => {
    const html = await systemModelPage('missing');
    expect(html).toContain('Set up scanning');
    expect(html).toContain('Scanning is not set up for this project yet.');
    expect(html).not.toMatch(/>Scan<\/span>/);
  });

  it('scans once scanning is set up', async () => {
    const html = await systemModelPage('ready');
    expect(html).toMatch(/>Scan<\/span>/);
    expect(html).not.toContain('Set up scanning');
  });

  it('offers the scanner the build files point to first', () => {
    expect(stacksToOffer('dotnet')).toEqual(['dotnet', 'java']);
    expect(stacksToOffer(null)).toEqual(['java', 'dotnet']);
  });
});
