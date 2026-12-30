import { describe, expect, it } from 'bun:test';
import {
  applyDesignDoc,
  emptyModelFor,
  withoutRemoved,
} from '#backend/app/design-docs/apply-design-doc';
import {
  DesignDocument,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc';
import {
  type Relation,
  SystemModel,
} from '#backend/app/system-model/system-model';
import { invokes, modelOf, state } from '../support/system-model-of';

const ORDER = 'building_block|sales.orders.Order';
const ORDER_LINE = 'building_block|sales.orders.OrderLine';
const PRICE = 'building_block|sales.pricing.Price';
const PLACE = 'behavior|sales.orders.Order.place';
const PRICE_OF = 'behavior|sales.pricing.Price.of';
const REFUND = 'building_block|sales.refunds.Refund';
const ISSUE = 'behavior|sales.refunds.Refund.issue';
const RULE = 'rule|sales.orders.Paid orders only';

const model = modelOf(
  [ORDER, ORDER_LINE, PRICE],
  [PLACE, PRICE_OF],
  [state(ORDER, ORDER_LINE, 'lines'), invokes(PLACE, PRICE_OF)],
);

const designOf = (content: Partial<DesignDocumentInput>) =>
  DesignDocument.parse({
    id: '2026-12-15-refunds',
    name: 'Refunds',
    description: '',
    ...content,
  });

const blockOf = (overlaid: SystemModel, id: string) =>
  overlaid.buildingBlocks.find((block) => block.id === id);
const has = (relations: readonly Relation[], wanted: Record<string, string>) =>
  relations.some((relation) =>
    Object.entries(wanted).every(
      ([key, value]) => (relation as Record<string, unknown>)[key] === value,
    ),
  );

describe('A design applied to the model', () => {
  it('puts in what the design adds, marked added, under its parent', () => {
    const { model: applied, changes } = applyDesignDoc(
      model,
      designOf({
        buildingBlocks: {
          added: [
            {
              id: REFUND,
              name: { value: 'Refund' },
              type: { value: 'aggregate' },
            },
          ],
        },
        behaviors: { added: [{ id: ISSUE, name: { value: 'issue' } }] },
      }),
    );
    expect(blockOf(applied, REFUND)?.type).toBe('aggregate');
    expect(changes[REFUND]).toBe('added');
    expect(changes[ISSUE]).toBe('added');
    expect(applied.modules.map(({ id }): string => id)).toContain(
      'module|sales.refunds',
    );
    expect(changes['module|sales.refunds']).toBeUndefined();
    expect(
      has(applied.relations, {
        kind: 'module_contains_module',
        from: 'module|sales',
        to: 'module|sales.refunds',
      }),
    ).toBe(true);
    expect(
      has(applied.relations, {
        kind: 'module_contains_block',
        from: 'module|sales.refunds',
        to: REFUND,
      }),
    ).toBe(true);
    expect(
      has(applied.relations, { kind: 'exposes', from: REFUND, to: ISSUE }),
    ).toBe(true);
    expect(SystemModel.safeParse(applied).success).toBe(true);
  });

  it("keeps the model's element where a modification writes nothing but its id", () => {
    const { model: applied, changes } = applyDesignDoc(
      model,
      designOf({ buildingBlocks: { modified: [{ id: ORDER }] } }),
    );
    expect(blockOf(applied, ORDER)).toEqual(blockOf(model, ORDER));
    expect(changes[ORDER]).toBe('modified');
  });

  it('writes the fields a modification gives over the model’s', () => {
    const { model: applied } = applyDesignDoc(
      model,
      designOf({
        buildingBlocks: {
          modified: [{ id: ORDER, type: { value: 'entity' } }],
        },
      }),
    );
    expect(blockOf(applied, ORDER)?.type).toBe('entity');
    expect(blockOf(applied, ORDER)?.name).toBe('Order');
  });

  it('leaves what the design does not name as the model has it, unmarked', () => {
    const { model: applied, changes } = applyDesignDoc(model, designOf({}));
    expect(applied).toEqual(model);
    expect(changes).toEqual({});
  });

  it('keeps what the design removes, marked removed, on its parent', () => {
    const { model: applied, changes } = applyDesignDoc(
      model,
      designOf({ buildingBlocks: { removed: [ORDER_LINE] } }),
    );
    expect(blockOf(applied, ORDER_LINE)).toEqual(blockOf(model, ORDER_LINE));
    expect(changes[ORDER_LINE]).toBe('removed');
    expect(
      has(applied.relations, { kind: 'module_contains_block', to: ORDER_LINE }),
    ).toBe(true);
  });

  it('drops a relation the design removes, by its key', () => {
    const { model: applied } = applyDesignDoc(
      model,
      designOf({
        relations: {
          removed: [
            {
              kind: 'has_state',
              from: ORDER,
              to: ORDER_LINE,
              name: 'lines',
            },
          ],
        },
      }),
    );
    expect(has(applied.relations, { kind: 'has_state', from: ORDER })).toBe(
      false,
    );
    expect(applied.relations).toHaveLength(model.relations.length - 1);
  });

  it('keeps whether a state it modifies is the source of truth, and makes one it adds its own', () => {
    const copied: SystemModel = {
      ...model,
      relations: model.relations.map((relation) =>
        relation.kind === 'has_state'
          ? { ...relation, sourceOfTruth: false }
          : relation,
      ),
    };
    const { model: applied } = applyDesignDoc(
      copied,
      designOf({
        relations: {
          modified: [
            {
              kind: 'has_state',
              from: ORDER,
              name: 'lines',
              to: { changed: false },
              cardinality: { value: '*' },
            },
          ],
          added: [
            {
              kind: 'has_state',
              from: ORDER,
              name: 'price',
              to: { value: PRICE },
              cardinality: { value: '1' },
            },
          ],
        } as DesignDocumentInput['relations'],
      }),
    );
    const stateNamed = (name: string) =>
      applied.relations.find(
        (relation) => relation.kind === 'has_state' && relation.name === name,
      );
    expect(stateNamed('lines')).toEqual({
      kind: 'has_state',
      from: ORDER,
      to: ORDER_LINE,
      name: 'lines',
      cardinality: '*',
      sourceOfTruth: false,
    } as Relation);
    expect(stateNamed('price')).toMatchObject({
      to: PRICE,
      sourceOfTruth: true,
    });
    expect(SystemModel.safeParse(applied).success).toBe(true);
  });

  it('keeps the examples of a scenario it modifies', () => {
    const SCENARIO = `scenario|sales.orders.Paid orders only.A paid order passes`;
    const examples = { header: ['total'], rows: [['10']] };
    const withScenario = SystemModel.parse({
      ...model,
      scenarios: [
        {
          id: SCENARIO,
          name: 'A paid order passes',
          source: { path: 'Spec.cs' },
          steps: [{ kind: 'given', text: 'a paid order' }],
          examples,
        },
      ],
    });
    const { model: applied } = applyDesignDoc(
      withScenario,
      designOf({
        scenarios: {
          modified: [
            {
              id: SCENARIO,
              steps: { value: [{ kind: 'when', text: 'it is placed' }] },
            },
          ],
        },
      }),
    );
    expect(applied.scenarios[0]).toMatchObject({
      steps: [{ kind: 'when', text: 'it is placed' }],
      examples,
    });
  });

  it('lays a design over nothing in a green field', () => {
    const { model: applied, changes } = applyDesignDoc(
      emptyModelFor('Refunds'),
      designOf({
        buildingBlocks: {
          added: [{ id: REFUND, type: { value: 'aggregate' } }],
        },
      }),
    );
    expect(applied.modules.map(({ id }): string => id).sort()).toEqual([
      'module|sales',
      'module|sales.refunds',
    ]);
    expect(blockOf(applied, REFUND)?.name).toBe('Refund');
    expect(Object.keys(changes)).toEqual([REFUND]);
  });
});

describe('What a design speaks of', () => {
  it('is every element it names, and nothing it leaves alone', () => {
    const { designed } = applyDesignDoc(
      model,
      designOf({
        buildingBlocks: { modified: [{ id: ORDER }], removed: [ORDER_LINE] },
      }),
    );
    expect(designed).toEqual([ORDER, ORDER_LINE]);
  });

  it('takes in what a changed relation hangs from, never a rule', () => {
    const { designed } = applyDesignDoc(
      model,
      designOf({
        rules: {
          added: [{ id: RULE, kind: { value: 'validation' } }],
        },
        relations: {
          added: [{ kind: 'behavior_governs_rule', from: PLACE, to: RULE }],
        },
      }),
    );
    expect(designed).toEqual([PLACE]);
  });
});

describe('The model a design leaves', () => {
  it('holds nothing the design removes, nor any relation from or to it', () => {
    const left = withoutRemoved(
      applyDesignDoc(
        model,
        designOf({ buildingBlocks: { removed: [ORDER_LINE] } }),
      ),
    );
    expect(blockOf(left, ORDER_LINE)).toBeUndefined();
    expect(
      left.relations.some(
        ({ from, to }) => from === ORDER_LINE || to === ORDER_LINE,
      ),
    ).toBe(false);
    expect(blockOf(left, ORDER)).toBeDefined();
  });
});

describe('The problems and decisions of a design applied to the model', () => {
  const SLOW = 'problem|Refunds take days';
  const KEEP = 'decision|Keep orders';
  const withDecision = SystemModel.parse({
    ...model,
    decisions: [
      {
        id: KEEP,
        name: 'Keep orders',
        circumstances: 'Audits.',
        options: [{ name: 'Keep', description: 'Never delete.' }],
        choice: { option: 'Keep', rationale: 'The law asks for it.' },
      },
    ],
  });

  it('puts in the problem it adds, and the relation that solves it', () => {
    const { model: applied, changes } = applyDesignDoc(
      withDecision,
      designOf({
        problems: {
          added: [
            {
              id: SLOW,
              name: { value: 'Refunds take days' },
              definition: { value: 'A customer waits days for the money.' },
            },
          ],
        },
        relations: {
          added: [{ kind: 'decision_solves_problem', from: KEEP, to: SLOW }],
        },
      }),
    );

    expect(applied.problems).toMatchObject([
      { id: SLOW, definition: 'A customer waits days for the money.' },
    ]);
    expect(changes).toEqual({ [SLOW]: 'added' });
    expect(
      has(applied.relations, {
        kind: 'decision_solves_problem',
        from: KEEP,
        to: SLOW,
      }),
    ).toBe(true);
    expect(SystemModel.safeParse(applied).success).toBe(true);
  });

  it('writes what it changes of a decision and keeps the rest', () => {
    const { model: applied } = applyDesignDoc(
      withDecision,
      designOf({
        decisions: {
          modified: [{ id: KEEP, circumstances: { value: 'GDPR.' } }],
        },
      }),
    );

    expect(applied.decisions).toEqual([
      { ...withDecision.decisions[0]!, circumstances: 'GDPR.' },
    ]);
  });

  it('leaves a removed decision out of the model without what it removes', () => {
    const applied = applyDesignDoc(
      withDecision,
      designOf({ decisions: { removed: [KEEP] } }),
    );

    expect(applied.changes[KEEP]).toBe('removed');
    expect(withoutRemoved(applied).decisions).toEqual([]);
  });
});
