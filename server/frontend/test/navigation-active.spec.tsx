import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  spyOn,
} from 'bun:test';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { getRouter } from '../src/router';
import { MantineProvider } from '../src/shared/design-system/provider';
import { getContext } from '../src/shared/query/query-client';

const CHANGE = '2026-01-01-scheduling';
const NOTES = '2026-01-01-notes';
const DOC = '2026-01-02-partial-refunds';

const NAVIGATION = {
  id: CHANGE,
  name: 'Scheduling',
  key: 'NOE-1',
  type: 'feature',
  status: 'design',
  entries: [
    { id: NOTES, name: 'Notes', kind: 'document' },
    { id: DOC, name: 'Partial refunds', kind: 'design-doc' },
  ],
};

const EMPTY_DESIGN_DOC = {
  id: DOC,
  name: { value: 'Doc A' },
  description: { value: '' },
  modules: { added: [], removed: [], modified: [] },
  buildingBlocks: { added: [], removed: [], modified: [] },
  behaviors: { added: [], removed: [], modified: [] },
  implemented: false,
};

const fetchSpy = spyOn(globalThis, 'fetch');

beforeAll(() => {
  fetchSpy.mockImplementation(((input: RequestInfo | URL) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (url.endsWith('/navigation')) {
      return Promise.resolve(Response.json({ changes: [NAVIGATION] }));
    }
    if (url.includes('/design-docs/')) {
      return Promise.resolve(
        Response.json({
          document: EMPTY_DESIGN_DOC,
          outline: [],
        }),
      );
    }
    if (url.includes('/documents/')) {
      return Promise.resolve(
        Response.json({
          document: {
            document_id: 'notes',
            title: 'Notes',
            date: '2026-01-01',
            content: 'Notes.',
          },
        }),
      );
    }
    if (url.endsWith('/design-docs')) {
      return Promise.resolve(Response.json({ designDocs: [] }));
    }
    if (url.endsWith('/documents')) {
      return Promise.resolve(Response.json({ documents: [] }));
    }
    return Promise.resolve(Response.json({ change: NAVIGATION }));
  }) as typeof fetch);
});

afterEach(() => fetchSpy.mockClear());
afterAll(() => fetchSpy.mockRestore());

async function currentLinks(url: string): Promise<(string | undefined)[]> {
  const context = getContext();
  const router = getRouter(context);
  router.update({
    context,
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  const html = renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={context.queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>,
  );
  return [...html.matchAll(/<a [^>]*>/g)]
    .filter((tag) => /aria-current="page"|data-active="true"/.test(tag[0]))
    .map((tag) => /href="([^"]*)"/.exec(tag[0])?.[1]);
}

describe('the navigation', () => {
  it.each([
    `/changes/${CHANGE}`,
    `/changes/${CHANGE}/documents/${NOTES}`,
    `/changes/${CHANGE}/design-docs/${DOC}`,
    '/system-model',
  ])('marks one link at %s', async (url) => {
    expect(await currentLinks(url)).toEqual([url]);
  });

  it.each([`/changes/${CHANGE}/documents`, `/changes/${CHANGE}/design-docs`])(
    'marks nothing at the list page %s, which the bar only names',
    async (url) => {
      expect(await currentLinks(url)).toEqual([]);
    },
  );

  it('leaves a heading to its item once the item is open', async () => {
    expect(
      await currentLinks(`/changes/${CHANGE}/design-docs/${DOC}`),
    ).not.toContain(`/changes/${CHANGE}/design-docs`);
  });

  it('stays on the view being read while the reader moves about inside it', async () => {
    expect(
      await currentLinks(
        `/changes/${CHANGE}/design-docs/${DOC}?node=module%7Cx&q=slot`,
      ),
    ).toEqual([
      `/changes/${CHANGE}/design-docs/${DOC}?node=module%7Cx&amp;q=slot`,
    ]);
  });

  it('marks the view the address names', async () => {
    expect(
      await currentLinks(
        `/changes/${CHANGE}/design-docs/${DOC}?view=requirements`,
      ),
    ).toEqual([`/changes/${CHANGE}/design-docs/${DOC}?view=requirements`]);
  });
});
