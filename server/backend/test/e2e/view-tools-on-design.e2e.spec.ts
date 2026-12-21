import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { systemClock } from '#backend/app/clock';
import type { ViewToolName } from '#backend/app/views/view-desk';
import { DesignDocShelf } from '#backend/app/views/views';
import { createServices } from '#backend/boot/services';
import { NoesisDir } from '#backend/platform/files/noesis-dir';
import { fakeAgent } from '../support/fake-agent-host';
import { fakeLauncher } from '../support/fake-launcher';

const EXAMPLE = resolve(__dirname, '../../../../examples/ecommerce-dotnet');
const CANCEL = '2026-12-20-cancel-a-wholesale-order';
const DESIGN = DesignDocShelf.parse({ changeId: CANCEL, docId: CANCEL });
const PROCESS = 'manual_process|Wholesale order cancellation';

let root: string;
let services: ReturnType<typeof createServices>;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'noesis-views-'));
  await cp(join(EXAMPLE, '.noesis'), join(root, '.noesis'), {
    recursive: true,
    filter: (path) => !/[\\/]\.noesis[\\/](local|sessions|logs)$/.test(path),
  });
  services = createServices(
    new NoesisDir(root),
    fakeAgent(systemClock),
    fakeLauncher(),
  );
});

afterAll(() => rm(root, { recursive: true, force: true }));

const use = async (tool: ViewToolName, input: Record<string, unknown>) =>
  services.useViewTool.handle({ shelf: DESIGN, tool, input });

const idsIn = (text: string) =>
  text
    .split('\n')
    .slice(1)
    .map((line) => line.split(' (')[0] ?? '');

describe('view tools on the "Cancel a wholesale order" design document (examples/ecommerce-dotnet)', () => {
  it('finds what the design adds, marked so', async () => {
    const { text } = await use('search_elements', { words: 'cancel' });
    expect(text).toContain(
      'building_block|Sales.WholesaleOrdering.CancelOrder (command, added by the design)',
    );
    expect(text).toContain(`${PROCESS} (manual_process, added by the design)`);
  });

  it('finds the process "Wholesale order cancellation" and what it relates to', async () => {
    const { text } = await use('get_relations', { element: PROCESS });
    expect(text).not.toContain('Unknown');
    expect(text).toContain('Wholesale order cancellation');
    expect(text.split('\n').length).toBeGreaterThan(1);
  });

  it("lists the model's business rules, and only them, the design's own among them", async () => {
    const { text } = await use('search_elements', { kinds: ['rule'] });
    const found = idsIn(text);
    expect(found.length).toBeGreaterThan(39);
    expect(found.every((id) => id.startsWith('rule|'))).toBe(true);
    expect(text).toContain(
      'rule|Sales.WholesaleOrdering.Placed order is cancelled free of charge only within two hours of placing (rule, added by the design)',
    );
  });

  it('finds the rules of a module through what governs them there', async () => {
    const { text } = await use('search_elements', {
      kinds: ['rule'],
      within: 'module|Sales.WholesaleOrdering',
    });
    expect(idsIn(text).length).toBeGreaterThan(0);
    expect(text).toContain(
      'rule|Sales.WholesaleOrdering.Placed order is cancelled free of charge only within two hours of placing',
    );
  });

  it('makes a view of the design objects where its rules are checked, which keeps them', async () => {
    const rules = idsIn(
      (await use('search_elements', { kinds: ['rule'], changed: 'added' }))
        .text,
    );
    const made = await use('create_view', {
      name: 'Where the cancellation rules are checked',
      elements: rules,
    });
    expect(made.refused).toBe(false);
    expect(made.text).toContain('stand in for them');
    const view = made.text.match(/view\|[\w-]+/)?.[0] ?? '';
    const shown = await use('get_view', { view });
    expect(shown.text).toContain(
      'behavior|Sales.WholesaleOrdering.WholesaleOrderingService.Cancel wholesale order',
    );
    const again = await use('get_view', { view });
    expect(again.text).toBe(shown.text);
  });

  it('names the most connected building blocks with their counts', async () => {
    const { text } = await use('most_connected', {
      kinds: ['aggregate', 'entity', 'application_service'],
      top: 3,
    });
    const counts = [...text.matchAll(/: (\d+) relations/g)].map((m) =>
      Number(m[1]),
    );
    expect(counts.length).toBe(3);
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
  });
});
