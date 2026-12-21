import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createUiApp } from '#backend/adapters/in/ui/ui.routes';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import {
  type AskViewAgent,
  askViewAgentHandler,
  type ViewAgentEvent,
} from '#backend/app/views/ask-view-agent';
import type { ViewQuestion } from '#backend/app/views/view-agent';
import { modelOf, state } from '../support/system-model-of';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';
const PRICE = 'building_block|sales.pricing.UnitPrice';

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

describe('ui view agent route', () => {
  const asked = async (
    work: (
      use: (tool: string, input: unknown) => string,
      question: ViewQuestion,
    ) => void,
    question: Partial<AskViewAgent> = {},
  ): Promise<ViewAgentEvent[]> => {
    const app = createUiApp({
      ...t,
      askViewAgent: askViewAgentHandler(
        new SystemModelsFileRepository(t.noesis),
        {
          async *answer(given) {
            work((name, input) => {
              const tool = given.tools.find((each) => each.name === name)!;
              return tool.run(input).text;
            }, given);
            yield { kind: 'text', text: 'Done.' };
          },
        },
      ),
    });
    const response = await app.request(
      '/views/agent',
      json('POST', {
        message: 'Show me orders',
        earlier: [],
        slices: [],
        open: [],
        ...question,
      }),
    );
    expect(response.status).toBe(200);
    return (await response.text())
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => JSON.parse(line) as ViewAgentEvent);
  };
  const actsOf = (events: ViewAgentEvent[]) =>
    events.flatMap((event) => (event.kind === 'act' ? event.act : []));

  const scanned = () =>
    new SystemModelsFileRepository(t.noesis).save(
      modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]),
    );

  it('says there is no model to look at before the first scan', async () => {
    expect(await asked(() => {})).toEqual([
      { kind: 'failed', reason: 'no_system_model' },
    ]);
  });

  it('makes a view of what is found, with the modules round it, before the words on it', async () => {
    await scanned();
    let found = '';
    const events = await asked((use) => {
      found = use('search_elements', { words: 'unit price' });
      use('create_view', { name: 'Prices', elements: [PRICE] });
    });
    expect(found).toBe(`1 elements:\n${PRICE} (aggregate)`);
    expect(events.map(({ kind }) => kind)).toEqual(['act', 'text']);
    expect(actsOf(events)).toEqual([
      {
        do: 'create',
        view: expect.stringMatching(/^view\|/),
        name: 'Prices',
        elements: ['module|sales', 'module|sales.pricing', PRICE],
        named: ['UnitPrice'],
      },
    ]);
  });

  describe('with more than 500 elements at once', () => {
    const BIG = Array.from(
      { length: 501 },
      (_, at) => `building_block|big.Block${at}`,
    );
    const scannedBig = () =>
      new SystemModelsFileRepository(t.noesis).save(
        modelOf([ORDER, ...BIG], [], []),
      );

    it('changes nothing, and asks the user, until they confirm it', async () => {
      await scannedBig();
      let answer = '';
      const events = await asked((use) => {
        answer = use('create_view', { name: 'All', elements: ['module|big'] });
      });
      expect(answer).toContain('502 elements');
      expect(answer).toContain('Nothing was changed');
      expect(actsOf(events)).toEqual([]);
      expect(events).toContainEqual({ kind: 'asks_many', elements: 502 });
    });

    it('makes the view once the user has confirmed it', async () => {
      await scannedBig();
      let prompt: ViewQuestion | null = null;
      const events = await asked(
        (use, question) => {
          prompt = question;
          use('create_view', { name: 'All', elements: ['module|big'] });
        },
        { allowsMany: true },
      );
      expect(prompt!.allowsMany).toBe(true);
      expect(actsOf(events)).toHaveLength(1);
      expect(events.some(({ kind }) => kind === 'asks_many')).toBe(false);
    });

    it('asks too when an addition takes a view past 500', async () => {
      await scannedBig();
      const events = await asked(
        (use) => {
          use('add_to_view', { view: 'view|1', elements: ['module|big'] });
        },
        {
          slices: [
            { id: 'view|1', kind: 'view', name: 'Orders', holds: [ORDER] },
          ],
        },
      );
      expect(actsOf(events)).toEqual([]);
      expect(events).toContainEqual({ kind: 'asks_many', elements: 503 });
    });
  });

  it('reads what an element relates to', async () => {
    await scanned();
    let relations = '';
    await asked((use) => {
      relations = use('get_relations', { element: ORDER });
    });
    expect(relations).toContain(`${ORDER} has_state ${PRICE}`);
    expect(relations).toContain(
      `${ORDER} building_block_depends_on_building_block ${PRICE}`,
    );
  });

  it('changes only views, never a layer of the model, and only with known elements', async () => {
    await scanned();
    const answers: string[] = [];
    const events = await asked(
      (use) => {
        answers.push(
          use('add_to_view', { view: 'layer|Domain', elements: [ORDER] }),
          use('delete_view', { view: 'layer|Domain' }),
          use('add_to_view', { view: 'view|1', elements: ['module|nowhere'] }),
          use('create_view', { name: 'orders', elements: [ORDER] }),
        );
        use('rename_view', { view: 'layer|Domain', name: 'Core' });
        use('add_to_view', { view: 'view|1', elements: [PRICE] });
        use('remove_from_view', {
          view: 'view|1',
          elements: ['module|sales.pricing'],
        });
      },
      {
        slices: [
          { id: 'layer|Domain', kind: 'layer', name: 'Domain', holds: [ORDER] },
          { id: 'view|1', kind: 'view', name: 'Orders', holds: [ORDER] },
        ],
      },
    );
    expect(answers[0]).toContain('part of the model');
    expect(answers[1]).toContain('part of the model');
    expect(answers[2]).toContain('no module|nowhere');
    expect(answers[3]).toContain('taken');
    expect(actsOf(events)).toEqual([
      { do: 'rename', view: 'layer|Domain', name: 'Core' },
      {
        do: 'add',
        view: 'view|1',
        elements: ['module|sales', 'module|sales.pricing', PRICE],
        named: ['UnitPrice'],
      },
      {
        do: 'remove',
        view: 'view|1',
        elements: ['module|sales.pricing', PRICE],
        named: ['pricing'],
      },
    ]);
  });
});
