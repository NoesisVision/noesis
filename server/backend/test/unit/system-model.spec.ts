import { describe, expect, it } from 'bun:test';
import { z } from 'zod';
import {
  Cardinality,
  PrimitiveId,
  PrimitiveName,
  Relation,
  ScannedScenario,
  SourceLocation,
  SystemModel,
  TypeId,
} from '#backend/app/system-model/system-model';

const MODULE = 'module|sales.orders';
const ORDER = 'building_block|sales.orders.Order';
const PLACE = 'behavior|sales.orders.Order.place';
const CANCEL = 'behavior|sales.orders.Order.cancel';

const module = {
  id: MODULE,
  name: 'orders',
  source: { path: 'src/sales/orders' },
};
const block = {
  id: ORDER,
  name: 'Order',
  type: 'aggregate',
  source: { path: 'src/sales/orders/order.ts', startLine: 12, endLine: 40 },
};
const behavior = {
  id: PLACE,
  name: 'place',
  source: { path: 'src/sales/orders/order.ts', startLine: 30 },
};

const model = (patch: Record<string, unknown> = {}) => ({
  id: '01a0d22d-7f47-76b9-abd4-bd21d66a1d17',
  name: 'shop',
  scanned_at: '2026-09-25T08:00:00.000Z',
  modules: [module],
  buildingBlocks: [block],
  behaviors: [behavior],
  ...patch,
});

const withModule = (patch: Record<string, unknown>) =>
  model({ modules: [{ ...module, ...patch }] });
const withBlock = (patch: Record<string, unknown>) =>
  model({ buildingBlocks: [{ ...block, ...patch }] });
const withBehavior = (patch: Record<string, unknown>) =>
  model({ behaviors: [{ ...behavior, ...patch }] });
const withRelation = (relation: Record<string, unknown>) =>
  model({ relations: [relation] });

const isValid = (value: unknown) => SystemModel.safeParse(value).success;
const isRelation = (value: unknown) => Relation.safeParse(value).success;

describe('A system model', () => {
  it('records which unit was scanned and when', () => {
    expect(isValid(model())).toBe(true);
    expect(isValid(model({ id: undefined }))).toBe(false);
    expect(isValid(model({ id: 'shop' }))).toBe(false);
    expect(isValid(model({ name: undefined }))).toBe(false);
    expect(isValid(model({ scanned_at: undefined }))).toBe(false);
  });

  it('holds no element and no relation when the scanner found none', () => {
    const parsed = SystemModel.parse(
      model({
        modules: undefined,
        buildingBlocks: undefined,
        behaviors: undefined,
      }),
    );

    expect(parsed.modules).toEqual([]);
    expect(parsed.buildingBlocks).toEqual([]);
    expect(parsed.behaviors).toEqual([]);
    expect(parsed.relations).toEqual([]);
  });

  it('refuses a key it does not know, so nothing a scanner wrote is lost', () => {
    expect(isValid(model({ scanner: 'ts' }))).toBe(false);
    expect(isValid(withModule({ parent: null }))).toBe(false);
    expect(isValid(withBlock({ invariants: [] }))).toBe(false);
    expect(
      isValid(withBlock({ source: { path: 'order.ts', column: 4 } })),
    ).toBe(false);
    expect(isValid(withBehavior({ usedBuildingBlocks: [] }))).toBe(false);
  });

  it('keeps what an element has in relations, never in the element', () => {
    expect(isValid(withModule({ relations: [] }))).toBe(false);
    expect(
      isValid(
        withBlock({
          properties: [{ name: 'total', type: 'primitive|decimal' }],
        }),
      ),
    ).toBe(false);
    expect(isValid(withBehavior({ input: [] }))).toBe(false);
    expect(isValid(withBehavior({ output: [] }))).toBe(false);
    expect(isValid(withBehavior({ relations: [] }))).toBe(false);
  });

  it('reads back exactly as the scanner wrote it, with every default spelled out', () => {
    const parsed = SystemModel.parse(model());
    const written = z.encode(SystemModel, parsed);

    expect(SystemModel.parse(written)).toEqual(parsed);
    expect(written.modules?.[0]).toEqual({
      ...module,
      definition: null,
      source: { path: 'src/sales/orders', startLine: null, endLine: null },
    });
    expect(written.relations).toEqual([]);
    expect(written.commit).toBe(null);
  });
});

describe('A scanned element', () => {
  it('always says where in the code it was found', () => {
    expect(isValid(withModule({ source: undefined }))).toBe(false);
    expect(isValid(withBlock({ source: undefined }))).toBe(false);
    expect(isValid(withBehavior({ source: undefined }))).toBe(false);
  });

  it('has a definition only when the code gives one', () => {
    const parsed = SystemModel.parse(model());

    expect(parsed.modules[0]?.definition).toBe(null);
    expect(parsed.buildingBlocks[0]?.definition).toBe(null);
    expect(parsed.behaviors[0]?.definition).toBe(null);
  });

  it('is named by an id of its own kind', () => {
    expect(isValid(withModule({ id: ORDER }))).toBe(false);
    expect(isValid(withBlock({ id: MODULE }))).toBe(false);
    expect(isValid(withBehavior({ id: ORDER }))).toBe(false);
  });
});

describe('Where an element was found', () => {
  const isSource = (value: unknown) => SourceLocation.safeParse(value).success;

  it('names the lines it spans, counting from 1, each when the scanner knows it', () => {
    expect(SourceLocation.parse({ path: 'order.ts' })).toEqual({
      path: 'order.ts',
      startLine: null,
      endLine: null,
    });
    expect(isSource({ path: 'order.ts', startLine: 1, endLine: 9 })).toBe(true);
    expect(isSource({ path: 'order.ts', startLine: 0 })).toBe(false);
    expect(isSource({ path: 'order.ts', endLine: 0 })).toBe(false);
    expect(isSource({ path: 'order.ts', line: 3 })).toBe(false);
  });
});

describe('A scanned building block', () => {
  it('is always classified, by one of the known types', () => {
    expect(isValid(withBlock({ type: undefined }))).toBe(false);
    expect(isValid(withBlock({ type: 'controller' }))).toBe(false);
  });

  it('may be a message: a command, an event or a query', () => {
    expect(isValid(withBlock({ type: 'command' }))).toBe(true);
    expect(isValid(withBlock({ type: 'event' }))).toBe(true);
    expect(isValid(withBlock({ type: 'query' }))).toBe(true);
  });
});

describe('A scanned behavior', () => {
  it('has no type: what it does is read from the messages it takes and gives back', () => {
    expect(isValid(withBehavior({}))).toBe(true);
    expect(isValid(withBehavior({ type: 'Query' }))).toBe(false);
  });

  it('says nothing about who calls it: that is read from the relations that end at it', () => {
    expect(
      isValid(withBehavior({ visibility: { kind: 'public', actors: [] } })),
    ).toBe(false);
    expect(isValid(withBehavior({ visibility: { kind: 'private' } }))).toBe(
      false,
    );
  });
});

const ACTOR = 'actor|Support agent';
const PROCESS = 'manual_process|Refund a returned order';
const actor = {
  id: ACTOR,
  name: 'Support agent',
  source: { path: 'src/sales/orders/order.ts', startLine: 29 },
};
const manualProcess = {
  id: PROCESS,
  name: 'Refund a returned order',
  source: { path: 'test/refunds/refund-a-return.spec.ts' },
};

describe('An actor and a manual process', () => {
  it('are elements of their own, in no module, none until found', () => {
    const parsed = SystemModel.parse(
      model({ actors: [actor], manualProcesses: [manualProcess] }),
    );
    expect<unknown>(parsed.actors.map((a) => a.id)).toEqual([ACTOR]);
    expect<unknown>(parsed.manualProcesses.map((p) => p.id)).toEqual([PROCESS]);
    expect(SystemModel.parse(model()).actors).toEqual([]);
    expect(SystemModel.parse(model()).manualProcesses).toEqual([]);
    expect(
      isValid(model({ actors: [{ ...actor, id: 'actor|sales.Clerk' }] })),
    ).toBe(false);
  });

  it('say where they were found, a manual process too', () => {
    expect(
      isValid(
        model({ manualProcesses: [{ ...manualProcess, source: undefined }] }),
      ),
    ).toBe(false);
    expect(isValid(model({ actors: [{ ...actor, source: undefined }] }))).toBe(
      false,
    );
  });

  it.each([
    { kind: 'actor_invokes_behavior', from: ACTOR, to: PLACE },
    { kind: 'manual_process_invokes_behavior', from: PROCESS, to: PLACE },
    { kind: 'process_governs_rule', from: PROCESS, to: 'rule|sales.Paid' },
    {
      kind: 'scenario_illustrates_manual_process',
      from: 'scenario|Refund a returned order.Refunded',
      to: PROCESS,
    },
  ])('join by $kind', (relation) => {
    expect(isRelation(relation)).toBe(true);
  });

  it.each([
    { kind: 'performs', from: ACTOR, to: PROCESS },
    { kind: 'process_invokes_behavior', from: PROCESS, to: PLACE, order: 1 },
    { kind: 'process_invokes_behavior', from: PROCESS, to: PLACE },
  ])('join no longer by $kind', (relation) => {
    expect(isRelation(relation)).toBe(false);
  });

  it('join only ends of the kinds each relation allows', () => {
    expect(
      isRelation({ kind: 'actor_invokes_behavior', from: PROCESS, to: PLACE }),
    ).toBe(false);
    expect(
      isRelation({ kind: 'actor_invokes_behavior', from: ACTOR, to: PROCESS }),
    ).toBe(false);
    expect(
      isRelation({
        kind: 'manual_process_invokes_behavior',
        from: ACTOR,
        to: PLACE,
      }),
    ).toBe(false);
    expect(
      isRelation({
        kind: 'manual_process_invokes_behavior',
        from: PROCESS,
        to: PLACE,
        order: 1,
      }),
    ).toBe(false);
    expect(
      isRelation({
        kind: 'scenario_illustrates_manual_process',
        from: 'scenario|Refund a returned order.Refunded',
        to: 'rule|sales.Paid',
      }),
    ).toBe(false);
    expect(
      isRelation({
        kind: 'behavior_invokes_behavior',
        from: PROCESS,
        to: PLACE,
        order: 1,
      }),
    ).toBe(false);
    expect(
      isRelation({
        kind: 'process_governs_rule',
        from: PLACE,
        to: 'rule|sales.Paid',
      }),
    ).toBe(false);
  });
});

describe('A relation', () => {
  const slot = { name: 'total', to: 'primitive|decimal', cardinality: '1' };

  it.each([
    { kind: 'module_contains_module', from: MODULE, to: `${MODULE}.returns` },
    { kind: 'module_contains_block', from: MODULE, to: ORDER },
    {
      kind: 'extends',
      from: ORDER,
      to: 'building_block|sales.shared.Auditable',
    },
    { kind: 'has_state', from: ORDER, ...slot },
    { kind: 'exposes', from: ORDER, to: PLACE },
    { kind: 'has_input', from: PLACE, ...slot, position: 1 },
    { kind: 'has_output', from: PLACE, ...slot, name: 'result' },
    { kind: 'behavior_invokes_behavior', from: PLACE, to: CANCEL, order: 1 },
  ])('$kind is one the model knows', (relation) => {
    expect(isRelation(relation)).toBe(true);
    expect(isValid(withRelation(relation))).toBe(true);
  });

  it('has ends of the kinds its kind allows', () => {
    expect(
      isRelation({ kind: 'module_contains_module', from: MODULE, to: ORDER }),
    ).toBe(false);
    expect(
      isRelation({ kind: 'module_contains_block', from: MODULE, to: PLACE }),
    ).toBe(false);
    expect(isRelation({ kind: 'extends', from: ORDER, to: PLACE })).toBe(false);
    expect(isRelation({ kind: 'exposes', from: PLACE, to: PLACE })).toBe(false);
    expect(isRelation({ kind: 'has_state', from: PLACE, ...slot })).toBe(false);
    expect(
      isRelation({
        kind: 'behavior_invokes_behavior',
        from: PLACE,
        to: ORDER,
        order: 1,
      }),
    ).toBe(false);
  });

  it('is no has_collaborator: a block that does the work, held by another, is no relation', () => {
    const held = {
      kind: 'has_collaborator',
      from: ORDER,
      to: 'building_block|sales.pricing.Pricing',
      name: 'pricing',
      cardinality: '1',
    };
    expect(isRelation(held)).toBe(false);
    expect(isValid(withRelation(held))).toBe(false);
  });

  it('carries the data its edge shows, and nothing more', () => {
    expect(
      isRelation({
        kind: 'behavior_invokes_behavior',
        from: PLACE,
        to: CANCEL,
      }),
    ).toBe(false);
    expect(isRelation({ kind: 'has_input', from: PLACE, ...slot })).toBe(false);
    expect(
      isRelation({ kind: 'has_input', from: PLACE, ...slot, position: 0 }),
    ).toBe(false);
    expect(
      isRelation({ kind: 'has_state', from: ORDER, ...slot, definition: 'x' }),
    ).toBe(false);
    expect(
      isRelation({ kind: 'exposes', from: ORDER, to: PLACE, order: 1 }),
    ).toBe(false);
    expect(isRelation({ kind: 'implements', from: ORDER, to: ORDER })).toBe(
      false,
    );
  });
});

describe('A named slot', () => {
  const state = (patch: Record<string, unknown>) => ({
    kind: 'has_state',
    from: ORDER,
    name: 'total',
    to: 'primitive|decimal',
    cardinality: '1',
    ...patch,
  });

  it('always has a name, a type and a cardinality', () => {
    expect(isRelation(state({}))).toBe(true);
    expect(isRelation(state({ name: undefined }))).toBe(false);
    expect(isRelation(state({ to: undefined }))).toBe(false);
    expect(isRelation(state({ cardinality: undefined }))).toBe(false);
  });

  it('says a collection by its cardinality, never by its type', () => {
    expect(isRelation(state({ cardinality: '*' }))).toBe(true);
    expect(
      isRelation(state({ to: { collectionOf: 'primitive|decimal' } })),
    ).toBe(false);
  });

  it('says whether its state is the source of truth, and is one when a saved model does not say', () => {
    expect(Relation.parse(state({}))).toMatchObject({ sourceOfTruth: true });
    expect(Relation.parse(state({ sourceOfTruth: false }))).toMatchObject({
      sourceOfTruth: false,
    });
    expect(isRelation(state({ sourceOfTruth: 'no' }))).toBe(false);
    expect(SystemModel.parse(withRelation(state({}))).relations).toMatchObject([
      { kind: 'has_state', sourceOfTruth: true },
    ]);
  });

  it("is named 'result' when it is what a behavior gives back", () => {
    const output = {
      kind: 'has_output',
      from: PLACE,
      to: ORDER,
      cardinality: '0..1',
    };
    expect(isRelation({ ...output, name: 'result' })).toBe(true);
    expect(isRelation({ ...output, name: 'order' })).toBe(false);
    expect(isRelation(output)).toBe(false);
  });
});

describe('A cardinality', () => {
  it.each(Cardinality.options)('includes %p', (value) => {
    expect(Cardinality.safeParse(value).success).toBe(true);
  });

  it.each(['0..*', '1..*', 'many', 2])('excludes %p', (value) => {
    expect(Cardinality.safeParse(value).success).toBe(false);
  });
});

describe('The type of a slot', () => {
  const isType = (value: unknown) => TypeId.safeParse(value).success;

  it('names a building block of the model or a primitive', () => {
    expect(isType(ORDER)).toBe(true);
    expect(isType('primitive|string')).toBe(true);
  });

  it('never names a module, a behavior or a wrapper', () => {
    expect(isType(MODULE)).toBe(false);
    expect(isType(PLACE)).toBe(false);
    expect(isType({ collectionOf: ORDER })).toBe(false);
  });
});

describe('A primitive', () => {
  it.each(PrimitiveName.options)('includes %s', (name) => {
    expect(PrimitiveId.safeParse(`primitive|${name}`).success).toBe(true);
  });

  it.each(['primitive|money', 'string', 'primitive|', 'primitive|String'])(
    'excludes %p',
    (value) => {
      expect(PrimitiveId.safeParse(value).success).toBe(false);
    },
  );

  it('tells an agent the primitives it may name', () => {
    const schema = z.toJSONSchema(PrimitiveId, { io: 'input' });

    expect(schema.pattern).toContain('decimal');
    expect(schema.description).toContain("'primitive|uuid'");
  });
});

const RULE = 'rule|sales.orders.Paid orders only';
const SCENARIO = 'scenario|sales.orders.Paid orders only.Placing an order';
const rule = {
  id: RULE,
  name: 'Paid orders only',
  kind: 'state_change',
  source: { path: 'features/orders.feature', startLine: 4, endLine: null },
};
const scenario = {
  id: SCENARIO,
  name: 'Placing an order',
  description: 'The happy path.',
  steps: [
    { kind: 'given', text: 'a cart with one item' },
    { kind: 'when', text: 'the customer places the order' },
    { kind: 'then', text: 'the order is placed' },
  ],
  source: { path: 'features/orders.feature', startLine: 7, endLine: null },
};

describe('A scanned rule', () => {
  it('is an element of its own, which a behavior governs and a scenario illustrates', () => {
    const parsed = SystemModel.parse(
      model({
        rules: [rule],
        scenarios: [scenario],
        relations: [
          { kind: 'behavior_governs_rule', from: PLACE, to: RULE },
          { kind: 'scenario_illustrates_rule', from: SCENARIO, to: RULE },
        ],
      }),
    );

    expect<unknown>(parsed.rules.map((r) => r.id)).toEqual([RULE]);
    expect(parsed.relations.map((r) => r.kind)).toEqual([
      'behavior_governs_rule',
      'scenario_illustrates_rule',
    ]);
  });

  it('is none until the scanner finds one', () => {
    const parsed = SystemModel.parse(model());

    expect(parsed.rules).toEqual([]);
    expect(parsed.scenarios).toEqual([]);
  });

  it('is classified by its kind alone', () => {
    for (const kind of [
      'validation',
      'state_change',
      'post',
      'computation',
      'coordination',
      'configuration',
    ]) {
      expect(isValid(model({ rules: [{ ...rule, kind }] }))).toBe(true);
    }
    expect(isValid(model({ rules: [{ ...rule, kind: undefined }] }))).toBe(
      false,
    );
    expect(isValid(model({ rules: [{ ...rule, kind: 'Business' }] }))).toBe(
      false,
    );
    expect(isValid(model({ rules: [{ ...rule, category: 'Business' }] }))).toBe(
      false,
    );
  });

  it('is on no module, building block or behavior', () => {
    expect(isValid(withBlock({ rules: [] }))).toBe(false);
    expect(isValid(withBehavior({ rules: [] }))).toBe(false);
    expect(isValid(model({ modules: [{ ...module, rules: [] }] }))).toBe(false);
  });

  it('has a description only when the spec gives one', () => {
    expect(
      SystemModel.parse(model({ rules: [rule] })).rules[0]?.description,
    ).toBe(null);
  });

  it('is governed only by a behavior or a manual process, and illustrated only by a scenario', () => {
    expect(
      isValid(
        withRelation({ kind: 'behavior_governs_rule', from: ORDER, to: RULE }),
      ),
    ).toBe(false);
    expect(
      isValid(
        withRelation({
          kind: 'behavior_governs_rule',
          from: PLACE,
          to: SCENARIO,
        }),
      ),
    ).toBe(false);
    expect(
      isValid(withRelation({ kind: 'governs', from: PLACE, to: RULE })),
    ).toBe(false);
    expect(
      isValid(
        withRelation({
          kind: 'scenario_illustrates_rule',
          from: PLACE,
          to: RULE,
        }),
      ),
    ).toBe(false);
    expect(
      isValid(withRelation({ kind: 'illustrates', from: SCENARIO, to: RULE })),
    ).toBe(false);
  });
});

describe('A scanned scenario', () => {
  it('refuses a key it does not know', () => {
    expect(ScannedScenario.safeParse(scenario).success).toBe(true);
    expect(
      ScannedScenario.safeParse({ ...scenario, testedElementIds: [ORDER] })
        .success,
    ).toBe(false);
  });

  it('always has its steps and where the spec states it', () => {
    expect(ScannedScenario.safeParse({ ...scenario, steps: [] }).success).toBe(
      false,
    );
    expect(
      ScannedScenario.safeParse({ ...scenario, source: undefined }).success,
    ).toBe(false);
  });

  it('is named under what it illustrates: a rule, or a manual process', () => {
    expect(
      ScannedScenario.safeParse({
        ...scenario,
        id: 'scenario|Refund a returned order.Refunded',
      }).success,
    ).toBe(true);
    expect(
      ScannedScenario.safeParse({ ...scenario, id: 'scenario|Placing' })
        .success,
    ).toBe(false);
  });

  it('runs once unless it has a table of examples, a header and rows of values', () => {
    expect(ScannedScenario.parse(scenario).examples).toBe(null);
    expect(
      ScannedScenario.parse({
        ...scenario,
        examples: {
          header: ['quantity', 'refused'],
          rows: [
            ['0', 'true'],
            ['1', 'false'],
          ],
        },
      }).examples?.rows,
    ).toEqual([
      ['0', 'true'],
      ['1', 'false'],
    ]);
    expect(
      ScannedScenario.safeParse({
        ...scenario,
        examples: { header: [], rows: [['0']] },
      }).success,
    ).toBe(false);
    expect(
      ScannedScenario.safeParse({
        ...scenario,
        examples: { header: ['quantity'], rows: [[0]] },
      }).success,
    ).toBe(false);
  });
});

describe('The system, its problems and its decisions', () => {
  const at = { path: '.' };
  const SHOP = 'system|shop';
  const SLOW = 'problem|Refunds take days';
  const BY_LINE = 'decision|Refund by line';
  const decision = {
    id: BY_LINE,
    name: 'Refund by line',
    circumstances: 'Most returns are of a single line.',
    options: [{ name: 'By line', description: 'Fits returns.' }],
    choice: { option: 'By line', rationale: 'Customers wait less.' },
  };
  const scan = (patch: object) => ({
    id: '01a0d22d-7f47-76b9-abd4-bd21d66a1d17',
    name: 'shop',
    scanned_at: '2026-12-30T10:00:00.000Z',
    ...patch,
  });
  const relates = (kind: string, from: string, to: string) =>
    Relation.safeParse({ kind, from, to }).success;

  it('are none in a model saved before a model had them', () => {
    expect(SystemModel.parse(scan({}))).toMatchObject({
      systems: [],
      problems: [],
      decisions: [],
    });
  });

  it('may be several systems, each with deployable units of its own', () => {
    expect(
      SystemModel.safeParse(
        scan({
          systems: [
            { id: SHOP, name: 'shop', source: at },
            { id: 'system|billing', name: 'billing', source: at },
          ],
          relations: [
            {
              kind: 'system_contains_unit',
              from: SHOP,
              to: 'deployable_unit|Shop.Api',
            },
            {
              kind: 'system_contains_unit',
              from: 'system|billing',
              to: 'deployable_unit|Billing.Api',
            },
          ],
        }),
      ).success,
    ).toBe(true);
  });

  it('hold a decision only with its circumstances, options and choice, and a choice only with its rationale', () => {
    const holds = (written: object) =>
      SystemModel.safeParse(scan({ decisions: [written] })).success;

    expect(holds(decision)).toBe(true);
    for (const part of ['circumstances', 'options', 'choice'])
      expect(holds({ ...decision, [part]: undefined })).toBe(false);
    expect(holds({ ...decision, choice: { option: 'By line' } })).toBe(false);
  });

  it('join a decision to the problems it solves', () => {
    expect(relates('decision_solves_problem', BY_LINE, SLOW)).toBe(true);
    expect(relates('decision_solves_problem', SLOW, BY_LINE)).toBe(false);
  });

  it.each([
    [SHOP, true],
    [MODULE, true],
    [ORDER, true],
    [PLACE, true],
    ['deployable_unit|Shop.Api', true],
    ['deployment_container|Orders cluster', true],
    ['library|Shop.Kit', true],
    ['layer|domain', true],
    ['manual_process|Refund a return', true],
    ['rule|sales.orders.Paid only', false],
    ['scenario|sales.orders.Paid only.Unpaid', false],
    ['actor|Clerk', false],
    [SLOW, false],
    [BY_LINE, false],
  ])('let a decision shape %s: %s', (to, allowed) => {
    expect(relates('decision_shapes_element', BY_LINE, to)).toBe(allowed);
  });

  it('let a module embed a library', () => {
    expect(relates('module_embeds_library', MODULE, 'library|Shop.Kit')).toBe(
      true,
    );
    expect(relates('module_embeds_library', ORDER, 'library|Shop.Kit')).toBe(
      false,
    );
  });
});
