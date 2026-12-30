import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import type { z } from 'zod';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { DesignBuffer } from '#backend/app/design-buffer/design-buffer';
import { InvalidDesignDocError } from '#backend/app/design-docs/invalid-design-doc-error';
import { modelOf } from '../support/system-model-of';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDERS = 'module|sales.orders';
const ORDER = 'building_block|sales.orders.Order';
const CANCEL = 'behavior|sales.orders.Order.cancel';
const SLOW = 'problem|Refunds take days';

const bufferOf = (content: z.input<typeof DesignBuffer>) =>
  DesignBuffer.parse(content);

const problem = {
  id: SLOW,
  name: { value: 'Refunds take days' },
  stakeholder: { value: 'Support agents' },
  definition: { value: 'A customer waits days for the money.' },
};
const order = {
  id: ORDER,
  name: { value: 'Order' },
  type: { value: 'aggregate' as const },
  definition: { value: 'What a customer buys.' },
};
const cancel = {
  id: CANCEL,
  name: { value: 'cancel' },
  definition: { value: 'Cancels the order.' },
};
const exposesCancel = { kind: 'exposes' as const, from: ORDER, to: CANCEL };

let t: TestNoesis;

beforeEach(async () => {
  t = await testNoesis();
});

afterEach(() => t.cleanup());

const update = (content: z.input<typeof DesignBuffer>) =>
  t.updateDesignBuffer.handle({ buffer: bufferOf(content), writer: 'agent' });

const scanOrder = () =>
  new SystemModelsFileRepository(t.noesis).save(modelOf([ORDER], [], []));

async function refusalOf(write: Promise<void>): Promise<InvalidDesignDocError> {
  const error = await write.then(
    () => new Error('expected the write to be refused'),
    (e: unknown) => e,
  );
  if (!(error instanceof InvalidDesignDocError)) throw error;
  return error;
}

describe('The design buffer', () => {
  it('is empty until something is put in it', async () => {
    expect(await t.findDesignBuffer.handle()).toEqual(DesignBuffer.empty());
  });

  it('is one file of the graph and reads back as it was written', async () => {
    await update({ problems: { added: [problem] } });

    expect(
      await Bun.file(t.noesis.resolve('graph', 'design-buffer.json')).exists(),
    ).toBe(true);
    expect(await t.findDesignBuffer.handle()).toEqual(
      bufferOf({ problems: { added: [problem] } }),
    );
  });

  it('is replaced whole by an update', async () => {
    await update({ problems: { added: [problem] } });
    await update({});

    expect(await t.findDesignBuffer.handle()).toEqual(DesignBuffer.empty());
  });

  it('has no name of its own and is never marked as implemented', () => {
    for (const key of ['id', 'name', 'description', 'implemented'])
      expect(DesignBuffer.safeParse({ [key]: 'x' }).success).toBe(false);
  });

  it('takes a behavior on a building block of the scanned model', async () => {
    await scanOrder();
    await update({
      behaviors: { added: [cancel] },
      relations: { added: [exposesCancel] },
    });

    expect((await t.findDesignBuffer.handle()).behaviors.added).toHaveLength(1);
  });

  it('takes a behavior on a building block it adds itself', async () => {
    await update({
      modules: {
        added: [
          {
            id: 'module|sales',
            name: { value: 'sales' },
            definition: { value: 'Selling.' },
          },
          {
            id: ORDERS,
            name: { value: 'orders' },
            definition: { value: 'Orders.' },
          },
        ],
      },
      buildingBlocks: { added: [order] },
      behaviors: { added: [cancel] },
      relations: {
        added: [
          { kind: 'module_contains_module', from: 'module|sales', to: ORDERS },
          { kind: 'module_contains_block', from: ORDERS, to: ORDER },
          exposesCancel,
        ],
      },
    });

    expect((await t.findDesignBuffer.handle()).behaviors.added).toHaveLength(1);
  });

  it('refuses a behavior whose building block neither it nor the model has, and keeps what it held', async () => {
    await update({ problems: { added: [problem] } });

    const refusal = await refusalOf(
      update({
        behaviors: { added: [cancel] },
        relations: { added: [exposesCancel] },
      }),
    );

    expect(refusal.message).toStartWith('The design buffer breaks its rules');
    expect(refusal.violations).toEqual([
      {
        path: `relations.added[exposes|${ORDER}|${CANCEL}].from`,
        reason: 'unknownRelationEnd',
      },
    ]);
    expect((await t.findDesignBuffer.handle()).problems.added).toHaveLength(1);
  });

  it('modifies and removes only what the newest scan holds', async () => {
    const removing = { buildingBlocks: { removed: [ORDER] } };
    expect((await refusalOf(update(removing))).violations).toEqual([
      {
        path: `buildingBlocks.removed[${ORDER}]`,
        reason: 'changedInGreenField',
      },
    ]);

    await scanOrder();
    await update(removing);

    expect<unknown>(
      (await t.findDesignBuffer.handle()).buildingBlocks.removed,
    ).toEqual([ORDER]);
  });

  it("keeps a human's field from an agent's rewrite", async () => {
    const byHuman = { ...problem.definition, author: 'human' as const };
    await t.updateDesignBuffer.handle({
      buffer: bufferOf({
        problems: { added: [{ ...problem, definition: byHuman }] },
      }),
      writer: 'human',
    });

    const refusal = await refusalOf(
      update({
        problems: {
          added: [{ ...problem, definition: { ...byHuman, value: 'Other.' } }],
        },
      }),
    );

    expect(refusal.violations.map(({ reason }) => reason)).toEqual([
      'humanAuthor',
    ]);
  });
});
