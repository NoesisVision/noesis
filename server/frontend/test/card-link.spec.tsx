import { expect, it } from 'bun:test';
import { IconFiles } from '@tabler/icons-react';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MantineProvider } from '../src/shared/design-system/provider';
import { CardLink } from '../src/shared/ui/card-link';

async function render(component: () => ReactNode): Promise<string> {
  const router = createRouter({
    routeTree: createRootRoute({ component }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  }) as never as { load: () => Promise<void> };
  await router.load();
  return renderToStaticMarkup(
    <MantineProvider>
      <RouterProvider router={router as never} />
    </MantineProvider>,
  );
}

const card = () => (
  <CardLink
    to="/changes/$changeId/documents/$documentId"
    params={{
      changeId: '2026-01-01-scheduling',
      documentId: '2026-01-01-payment-retry-policy',
    }}
    title="Payment retry policy"
    icon={IconFiles}
    description="2026-09-14"
  />
);

it('is one link over the whole card, not a link inside one', async () => {
  const html = await render(card);
  expect(html).toContain(
    'href="/changes/2026-01-01-scheduling/documents/2026-01-01-payment-retry-policy"',
  );
  expect((html.match(/<a /g) ?? []).length).toBe(1);
  expect(html).toContain('mantine-Card-root');
});

it('titles the card an h2, under the h1 the view is headed with', async () => {
  expect(await render(card)).toMatch(/<h2[^>]*>Payment retry policy<\/h2>/);
});

it('takes the level it sits at, keeping the type scale', async () => {
  const html = await render(() => (
    <CardLink
      to="/changes/$changeId/documents/$documentId"
      params={{
        changeId: '2026-01-01-scheduling',
        documentId: '2026-01-01-payment-retry-policy',
      }}
      title="Payment retry policy"
      icon={IconFiles}
      headingLevel={3}
    />
  ));
  expect(html).toMatch(/<h3[^>]*>Payment retry policy<\/h3>/);
});

it('draws the kind it leads to, and a mark saying it is a link', async () => {
  const html = await render(card);
  expect(html).toContain('tabler-icon-files');
  expect(html).toContain('tabler-icon-link');
});
