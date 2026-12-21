import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { createMcpServer } from '#backend/adapters/in/mcp/mcp-server';
import { SessionDir } from '#backend/adapters/in/mcp/session-dir';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { DesignDocShelf, type Views } from '#backend/app/views/views';
import { textOf } from '../support/service-process';
import { modelOf, state } from '../support/system-model-of';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';
const PRICE = 'building_block|sales.pricing.UnitPrice';
const DESIGN = DesignDocShelf.parse({
  changeId: '2026-12-20-cancel',
  docId: '2026-12-20-cancel',
});

let t: TestNoesis;
let client: Client;

beforeEach(async () => {
  t = await testNoesis();
  const server = createMcpServer({
    ...t,
    version: '0.0.0-test',
    noesis: t.noesis,
    sessionFiles: await new SessionDir(t.noesis).open(),
  });
  client = new Client({ name: 'view-tools-spec', version: '0.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterEach(async () => {
  await client.close();
  await t.cleanup();
});

const use = async (name: string, args: Record<string, unknown>) => {
  const result = await client.callTool({ name, arguments: args });
  const refused = result.isError === true;
  if (!refused)
    expect(result.structuredContent).toEqual({ answer: textOf(result) });
  return { text: textOf(result), refused };
};

const kept = (
  shelf: Parameters<TestNoesis['findViews']['handle']>[0] = 'system-model',
) => t.findViews.handle(shelf);

const scanned = (ids = [ORDER, PRICE], relations = [state(ORDER, PRICE)]) =>
  new SystemModelsFileRepository(t.noesis).save(modelOf(ids, [], relations));

const designed = async () =>
  t.writeDesignDoc(await t.writeChange(DESIGN.changeId), {
    id: DESIGN.docId,
    name: 'Cancel',
    description: '',
  });

const ORDERS_VIEW: Views = {
  views: [
    { id: 'view|1', name: 'Orders', by: 'user', holds: [ORDER], places: {} },
  ],
  names: {},
};

describe('view tools', () => {
  it('says there is nothing to make views of before the first scan', async () => {
    const answer = await use('list_views', {});
    expect(answer.refused).toBe(true);
    expect(answer.text).toContain('scan the code first');
  });

  it('makes a view of what is found, with the modules round it, and asks the page to open it', async () => {
    await scanned();
    const found = await use('search_elements', { words: 'unit price' });
    expect(found.text).toBe(`1 elements:\n${PRICE} (aggregate)`);

    const made = await use('create_view', {
      name: 'Prices',
      elements: [PRICE],
    });

    expect(made.text).toMatch(/^Created view\|.+ "Prices" with 3 elements\.$/);
    const { views, opened } = await kept();
    expect(views).toEqual([
      {
        id: expect.stringMatching(/^view\|/),
        name: 'Prices',
        by: 'agent',
        holds: ['module|sales', 'module|sales.pricing', PRICE],
        places: {},
      },
    ]);
    expect(opened).toEqual({ view: views[0]!.id, at: expect.any(String) });
  });

  it('keeps a design document’s views apart, and wants both its change and its id', async () => {
    await scanned();
    await designed();
    await use('create_view', {
      name: 'Prices',
      elements: [PRICE],
      change: DESIGN.changeId,
      designDoc: DESIGN.docId,
    });
    expect((await kept(DESIGN)).views.map(({ name }) => name)).toEqual([
      'Prices',
    ]);
    expect((await kept()).views).toEqual([]);
    const half = await use('list_views', { change: DESIGN.changeId });
    expect(half.refused).toBe(true);
  });

  it('changes only views, never a layer of the model, and only with known elements', async () => {
    await scanned();
    await t.saveViews.handle({ shelf: 'system-model', views: ORDERS_VIEW });
    const refused = [
      await use('delete_view', { view: 'layer|Domain' }),
      await use('add_to_view', {
        view: 'view|1',
        elements: ['module|nowhere'],
      }),
      await use('create_view', { name: 'orders', elements: [ORDER] }),
    ];
    expect(refused.map(({ refused }) => refused)).toEqual([true, true, true]);
    expect(refused[1]!.text).toContain('no module|nowhere');
    expect(refused[2]!.text).toContain('taken');

    await use('add_to_view', { view: 'view|1', elements: [PRICE] });
    expect((await kept()).views[0]!.holds).toEqual([
      ORDER,
      'module|sales',
      'module|sales.pricing',
      PRICE,
    ]);
    await use('remove_from_view', {
      view: 'view|1',
      elements: ['module|sales.pricing'],
    });
    await use('rename_view', { view: 'view|1', name: 'Sales' });
    expect((await kept()).views[0]).toMatchObject({
      name: 'Sales',
      holds: [ORDER, 'module|sales'],
    });
    await use('delete_view', { view: 'view|1' });
    expect((await kept()).views).toEqual([]);
  });

  it('reads what an element relates to', async () => {
    await scanned();
    const { text } = await use('get_relations', { element: ORDER });
    expect(text).toContain(`${ORDER} has_state ${PRICE}`);
  });

  describe('with more than 500 elements at once', () => {
    const BIG = Array.from(
      { length: 501 },
      (_, at) => `building_block|big.Block${at}`,
    );

    it('changes nothing and tells the agent to ask, until the user confirmed it', async () => {
      await scanned([ORDER, ...BIG], []);
      const asked = await use('create_view', {
        name: 'All',
        elements: ['module|big'],
      });
      expect(asked.refused).toBe(true);
      expect(asked.text).toContain('502 elements');
      expect(asked.text).toContain('AskUserQuestion');
      expect((await kept()).views).toEqual([]);

      await use('create_view', {
        name: 'All',
        elements: ['module|big'],
        confirmed: true,
      });
      expect((await kept()).views[0]!.holds).toHaveLength(502);
    });
  });
});
