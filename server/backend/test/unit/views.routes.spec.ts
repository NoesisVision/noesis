import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createUiApp } from '#backend/adapters/in/ui/ui.routes';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';

const NO_VIEWS = {
  views: [],
  names: {},
};

const ORDERS = {
  id: 'view|1',
  name: 'Orders',
  by: 'user',
  holds: [ORDER],
  places: { [ORDER]: { x: 1, y: 2, width: 3, height: 4 } },
};

const json = (method: string, body: unknown) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

let t: TestNoesis;

beforeEach(async () => {
  t = await testNoesis();
});

afterEach(() => t.cleanup());

describe('ui views routes', () => {
  it('answers no views before any is saved', async () => {
    const response = await createUiApp(t).request('/views');
    expect(await response.json()).toEqual({ views: NO_VIEWS });
  });

  it('answers the views it saved, kept in a folder Git ignores', async () => {
    const app = createUiApp(t);
    const saved = { ...NO_VIEWS, views: [ORDERS] };

    const response = await app.request('/views', json('PUT', saved));

    expect(response.status).toBe(200);
    expect(await (await app.request('/views')).json()).toEqual({
      views: saved,
    });
    expect(
      JSON.parse(await readFile(t.noesis.resolve('local/views.json'), 'utf8')),
    ).toEqual(saved);
    expect(await readFile(t.noesis.resolve('.gitignore'), 'utf8')).toContain(
      'local/\n',
    );
  });

  it('refuses views of another shape and keeps what is saved', async () => {
    const app = createUiApp(t);
    const response = await app.request(
      '/views',
      json('PUT', { ...NO_VIEWS, views: [{ ...ORDERS, id: 'layer|Domain' }] }),
    );
    expect(response.status).toBe(400);
    expect(await (await app.request('/views')).json()).toEqual({
      views: NO_VIEWS,
    });
  });

  it('keeps a design document’s views apart from the system model’s', async () => {
    const app = createUiApp(t);
    const saved = { ...NO_VIEWS, views: [ORDERS] };
    const shelf = '/views/design-docs/2026-12-20-cancel/2026-12-20-cancel';

    const response = await app.request(shelf, json('PUT', saved));

    expect(response.status).toBe(200);
    expect(await (await app.request(shelf)).json()).toEqual({ views: saved });
    expect(await (await app.request('/views')).json()).toEqual({
      views: NO_VIEWS,
    });
    expect(
      JSON.parse(
        await readFile(
          t.noesis.resolve(
            'local/design-doc-views/2026-12-20-cancel/2026-12-20-cancel.json',
          ),
          'utf8',
        ),
      ),
    ).toEqual(saved);
  });

  it('answers not found for a design document id of another shape', async () => {
    const response = await createUiApp(t).request(
      '/views/design-docs/2026-12-20-cancel/..%2F..%2Fescape',
    );
    expect(response.status).toBe(404);
  });

  it('fails on a file it cannot read, rather than answer no views', async () => {
    await mkdir(t.noesis.resolve('local'), { recursive: true });
    await writeFile(t.noesis.resolve('local/views.json'), '{"views": 1}');
    const response = await createUiApp(t).request('/views');
    expect(response.status).toBe(500);
  });
});
