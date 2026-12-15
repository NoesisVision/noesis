import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { createUiApp } from '#backend/adapters/in/ui/ui.routes';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { scanSystemModelHandler } from '#backend/app/scanners/scan-system-model';
import { SystemModel } from '#backend/app/system-model/system-model';
import { SystemModelId } from '#backend/app/system-model/system-model-id';
import { modelOf, state } from '../support/system-model-of';
import { scannerFinding } from '../support/test-scanner';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';
const PRICE = 'building_block|sales.pricing.Price';

let t: TestNoesis;
let app: ReturnType<typeof createUiApp>;

beforeEach(async () => {
  t = await testNoesis();
  const found = SystemModel.parse({
    id: SystemModelId.mint(),
    name: 'shop',
    scanned_at: '2026-09-29T08:00:00.000Z',
  });
  app = createUiApp({
    ...t,
    scanSystemModel: scanSystemModelHandler(
      scannerFinding(found),
      new SystemModelsFileRepository(t.noesis),
    ),
  });
});

afterEach(() => t.cleanup());

describe('ui system models routes', () => {
  it('answers null before the first scan', async () => {
    const response = await app.request('/system-models/newest');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ systemModel: null });
  });

  it('scans and answers the model it stored as the newest', async () => {
    const response = await app.request('/system-models', { method: 'POST' });
    expect(response.status).toBe(201);
    const { systemModel } = (await response.json()) as {
      systemModel: SystemModel;
    };

    const newest = await app.request('/system-models/newest');
    expect(await newest.json()).toEqual({ systemModel });
  });

  it('answers no dependencies before the first scan', async () => {
    const response = await app.request('/system-models/newest/dependencies');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ dependencies: null });
  });

  it('answers the dependencies of the newest scan', async () => {
    await new SystemModelsFileRepository(t.noesis).save(
      modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]),
    );

    const response = await app.request('/system-models/newest/dependencies');
    const { dependencies } = (await response.json()) as {
      dependencies: { kind: string; from: string; to: string }[];
    };
    expect(dependencies.map(({ kind, from, to }) => [kind, from, to])).toEqual([
      ['building_block_depends_on_building_block', ORDER, PRICE],
      [
        'module_depends_on_module',
        'module|sales.orders',
        'module|sales.pricing',
      ],
    ]);
  });
});
