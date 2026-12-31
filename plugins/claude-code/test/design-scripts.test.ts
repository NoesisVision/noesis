import { describe, expect, test } from 'bun:test';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkDesign,
  openQuestions,
  questionsByKind,
  rulesToTrace,
} from '../skills/shared/scripts/check-design';
import { describeElements } from '../skills/shared/scripts/elements';
import {
  modelFileOf,
  readModelFile,
} from '../skills/shared/scripts/model-file';

const REFUND = 'building_block|sales.Refund';
const ISSUE = 'behavior|sales.Refund.Issue';
const PAID = 'rule|sales.Paid orders only';
const UNPAID = 'scenario|sales.Paid orders only.Unpaid order';

const value = (content: unknown) => ({ value: content });

const MODEL = modelFileOf({
  id: '1',
  buildingBlocks: [{ id: REFUND, name: 'Refund', type: 'aggregate' }],
  behaviors: [
    { id: ISSUE, name: 'Issue', definition: 'Gives the money back.' },
  ],
  relations: [
    { kind: 'exposes', from: REFUND, to: ISSUE },
    {
      kind: 'has_input',
      from: ISSUE,
      to: 'primitive|decimal',
      name: 'amount',
      cardinality: '1',
      position: 1,
    },
  ],
});

const PAID_RULE = {
  id: PAID,
  name: value('Paid orders only'),
  kind: value('validation'),
  description: value('Only a paid order is refunded.'),
};

const UNPAID_SCENARIO = {
  id: UNPAID,
  name: value('Unpaid order'),
  steps: value([{ kind: 'when', text: 'an unpaid order is refunded' }]),
};

const SOUND = {
  description: `See [the rule](<noesis:${PAID}>) and [Refund](noesis:${REFUND}).`,
  rules: { added: [PAID_RULE] },
  scenarios: { added: [UNPAID_SCENARIO] },
  relations: {
    added: [
      { kind: 'behavior_governs_rule', from: ISSUE, to: PAID },
      { kind: 'scenario_illustrates_rule', from: UNPAID, to: PAID },
    ],
  },
};

const input = (name: string, position: number) => ({
  kind: 'has_input',
  from: ISSUE,
  name,
  to: value('primitive|string'),
  cardinality: value('0..1'),
  position: value(position),
});

const found = (design: object) => checkDesign(modelFileOf(design), MODEL);

describe('elements', () => {
  test('prints an element of a model with its fields and relations', () => {
    expect(describeElements(MODEL, { find: ['refund.issue'] })).toBe(
      [
        ISSUE,
        '  definition: Gives the money back.',
        `  ${REFUND} exposes this`,
        '  has_input 1 amount: primitive|decimal',
      ].join('\n'),
    );
  });

  test('finds by any of the texts, in what an element says too', () => {
    const design = modelFileOf(SOUND);
    expect(
      describeElements(design, { find: ['unpaid order is', 'nothing'] }),
    ).toBe(
      [
        `${UNPAID} (added)`,
        '  when an unpaid order is refunded',
        `  scenario_illustrates_rule ${PAID} (added)`,
      ].join('\n'),
    );
  });

  test('shortens the ids of what is inside, and shows a diagram of few elements', () => {
    const design = modelFileOf({
      buildingBlocks: {
        modified: [{ id: REFUND, diagram: value('erDiagram') }],
      },
      relations: { added: [{ kind: 'exposes', from: REFUND, to: ISSUE }] },
    });
    expect(describeElements(design, { find: ['refund'] })).toBe(
      [
        `${REFUND} (modified)`,
        '  diagram:',
        '    erDiagram',
        '  exposes behavior|….Issue (added)',
      ].join('\n'),
    );
  });

  test('says so when nothing is found', () => {
    expect(describeElements(MODEL, { find: ['voucher'] })).toContain(
      'No element',
    );
  });

  test('gives only the ids of what is over the limit', () => {
    const modules = Array.from({ length: 62 }, (_, at) => ({
      id: `module|m${at}`,
      definition: 'A module.',
    }));
    const printed = describeElements(modelFileOf({ modules }));
    expect(printed).toContain('2 more, by id only:\nmodule|m60\nmodule|m61');
  });

  test('stays short enough to be read whole, and says what it left out', () => {
    const long = (count: number, length: number) =>
      describeElements(
        modelFileOf({
          modules: Array.from({ length: count }, (_, at) => ({
            id: `module|m${at}`,
            definition: 'x'.repeat(length),
          })),
        }),
      );
    const few = long(30, 1_000);
    expect(few.length).toBeLessThan(28_000);
    expect(few).toContain('more, by id only:');
    expect(few).toEndWith('module|m29');
    const many = long(3_000, 1_000);
    expect(many.length).toBeLessThan(28_000);
    expect(many).toMatch(/and \d+ not listed\.$/);
  });

  test('prints one element whole, however long it is', () => {
    const definition = 'x'.repeat(30_000);
    expect(
      describeElements(
        modelFileOf({ modules: [{ id: 'module|m', definition }] }),
      ),
    ).toContain(definition);
  });
});

describe('narrowing a search', () => {
  const rule = (path: string, description = '') => ({
    id: `rule|${path}`,
    description,
  });
  const FOUND_IN_MANY = modelFileOf({
    rules: [
      rule('sales.Prices.Limit', 'An order has a limit.'),
      rule('sales.orders.Late.Limit'),
      rule('sales.Late orders'),
    ],
    behaviors: [{ id: 'behavior|sales.Desk.Order(sales.Client)' }],
    buildingBlocks: [
      { id: 'building_block|sales.Order', type: 'aggregate' },
      { id: 'building_block|sales.OrderLine', type: 'value_object' },
    ],
  });
  const idsIn = (printed: string) =>
    printed
      .split('\n')
      .flatMap((each) => /^\w+\|.*?(?= \[|$)/.exec(each) ?? []);

  test('puts names before places, and places before texts', () => {
    expect(idsIn(describeElements(FOUND_IN_MANY, { find: ['order'] }))).toEqual(
      [
        'behavior|sales.Desk.Order(sales.Client)',
        'building_block|sales.Order',
        'rule|sales.Late orders',
        'building_block|sales.OrderLine',
        'rule|sales.orders.Late.Limit',
        'rule|sales.Prices.Limit',
      ],
    );
  });

  test('keeps to the kinds and the place asked for', () => {
    const ids = (search: object) =>
      idsIn(describeElements(FOUND_IN_MANY, search));
    expect(ids({ kinds: ['aggregate', 'behavior'] })).toHaveLength(2);
    expect(ids({ kinds: ['building_block'] })).toHaveLength(2);
    expect(ids({ within: 'Sales.Order' })).toEqual([
      'building_block|sales.Order',
    ]);
    expect(ids({ within: 'module|sales.orders', find: ['limit'] })).toEqual([
      'rule|sales.orders.Late.Limit',
    ]);
  });

  test('names the kinds there are when the one asked for is not', () => {
    expect(describeElements(FOUND_IN_MANY, { kinds: ['agregate'] })).toBe(
      'No element is of the kind agregate. Kinds here: rule (3), behavior (1), aggregate (1), value_object (1).',
    );
  });

  test('counts by kind and by the first place that parts what is too much', () => {
    const rules = ['orders', 'orders', 'prices'].flatMap((module, at) =>
      Array.from({ length: 30 }, (_, each) =>
        rule(`shop.sales.${module}.r${at}-${each}`),
      ),
    );
    const {
      0: head,
      1: kinds,
      2: places,
    } = describeElements(modelFileOf({ rules })).split('\n');
    expect(head).toStartWith('90 found');
    expect(kinds).toBe('--kind: rule (90)');
    expect(places).toBe(
      '--within: shop.sales.orders (60), shop.sales.prices (30)',
    );
  });

  test('takes its options in any order, and refuses others', async () => {
    const path = join(await mkdtemp(join(tmpdir(), 'noesis-model-')), 'f.json');
    await writeFile(
      path,
      JSON.stringify({ rules: [rule('a.X'), rule('b.X')] }),
    );
    const script = new URL(
      '../skills/shared/scripts/elements.ts',
      import.meta.url,
    ).pathname;
    const printed =
      await Bun.$`bun ${script} --within b ${path} --kind rule --find x`.text();
    expect(printed).toStartWith('rule|b.X');
    const refused = await Bun.$`bun ${script} ${path} --top 3`
      .nothrow()
      .quiet();
    expect(refused.exitCode).toBe(1);
  });
});

describe('reading a file', () => {
  const read = async (content: object) => {
    const path = join(await mkdtemp(join(tmpdir(), 'noesis-model-')), 'f.json');
    await writeFile(path, JSON.stringify(content));
    return readModelFile(path);
  };

  test('reads a tool answer that holds the model inline too', async () => {
    const { elements } = await read({
      systemModel: { behaviors: [{ id: ISSUE }] },
    });
    expect(elements.map(({ id }) => id)).toEqual([ISSUE]);
  });

  test('refuses a file that holds no model', () => {
    expect(read({ name: 'change' })).rejects.toThrow('holds no system model');
  });
});

describe('check-design', () => {
  test('finds nothing in a sound design', () => {
    expect(found(SOUND)).toEqual([]);
  });

  test('lists the added rules to trace, with what shows them', () => {
    const questions = new Map([
      ['validation', 'What is refused, for whom? Who must learn it?'],
    ]);
    expect(rulesToTrace(modelFileOf(SOUND), questions)).toEndWith(
      [
        'validation:',
        '  What is refused, for whom?',
        '  Who must learn it?',
        '- Paid orders only: Only a paid order is refunded.',
        '  shown by: Unpaid order',
      ].join('\n'),
    );
    expect(rulesToTrace(modelFileOf({}), questions)).toBe('');
  });

  test('writes its answer beside the design, ending with what to show the user', async () => {
    const path = join(await mkdtemp(join(tmpdir(), 'noesis-model-')), 'f.json');
    await writeFile(path, JSON.stringify(SOUND));
    const script = new URL(
      '../skills/shared/scripts/check-design.ts',
      import.meta.url,
    ).pathname;
    const printed = await Bun.$`bun ${script} ${path}`.text();
    const report = path.replace('.json', '.check.txt');
    expect(printed).toContain(report);
    const written = await readFile(report, 'utf8');
    expect(written).toContain('- Paid orders only: Only a paid order');
    expect(written.trim().split('\n').at(-1)).toStartWith('Before you save:');
  });

  test('finds a text left empty', () => {
    const scenario = { ...UNPAID_SCENARIO, description: value('') };
    expect(found({ ...SOUND, scenarios: { added: [scenario] } })).toEqual([
      `empty description: ${UNPAID}`,
    ]);
  });

  test('lists the open questions of the overview and of the elements', () => {
    expect(
      openQuestions(
        modelFileOf({
          description: '- Open question: Is it net? (not named yet) Here: yes.',
          rules: {
            added: [
              {
                id: PAID,
                description: value('Paid.\nOpen question: By whom? (sales)'),
              },
            ],
          },
        }),
      ),
    ).toEndWith(
      ['- Is it net? (not named yet) Here: yes.', '- By whom? (sales)'].join(
        '\n',
      ),
    );
    expect(openQuestions(modelFileOf(SOUND))).toContain('none is written down');
  });

  test('finds a rule and a scenario left without their relations', () => {
    expect(found({ ...SOUND, relations: { added: [] } })).toEqual([
      `${PAID} has no scenario`,
      `${PAID} is governed by nothing`,
      `${UNPAID} illustrates nothing`,
    ]);
  });

  test('takes the questions of every kind of rule from modelling.md', async () => {
    const modelling = await Bun.file(
      new URL('../skills/shared/modelling.md', import.meta.url),
    ).text();
    const questions = questionsByKind(modelling);
    expect([...questions.keys()]).toEqual([
      'validation',
      'state_change',
      'computation',
      'post',
      'coordination',
      'configuration',
    ]);
    expect(questions.get('computation')).toContain('Net or gross?');
  });

  test('finds a relation to what neither the design nor the model has', () => {
    expect(
      found({
        relations: {
          added: [
            {
              kind: 'behavior_invokes_behavior',
              from: ISSUE,
              to: 'behavior|sales.Clock.Now',
              order: value(1),
            },
          ],
        },
      }),
    ).toEqual([
      `behavior_invokes_behavior ${ISSUE} behavior|sales.Clock.Now refers to behavior|sales.Clock.Now, which neither the design nor the model has`,
    ]);
  });

  test('counts the inputs of the model when it checks their numbering', () => {
    const numbered = (position: number) =>
      found({ relations: { added: [input('reason', position)] } });
    expect(numbered(2)).toEqual([]);
    expect(numbered(3)).toEqual([
      `the inputs of ${ISSUE}, with those the model has, are numbered 1, 3`,
    ]);
  });

  test('finds what the model has already, but lets a saved problem be', () => {
    expect(
      checkDesign(
        modelFileOf({
          behaviors: { added: [{ id: ISSUE }] },
          problems: { added: [{ id: 'problem|Refunds take weeks' }] },
        }),
        modelFileOf({
          behaviors: [{ id: ISSUE }],
          problems: [{ id: 'problem|Refunds take weeks' }],
        }),
      ),
    ).toEqual([`${ISSUE} is added, but the model has it`]);
  });

  test('finds relations to a removed element, repeated ones and dead links', () => {
    expect(
      found({
        description: '[Gone](noesis:module|gone)',
        behaviors: { removed: [ISSUE] },
        buildingBlocks: { added: [{ id: 'building_block|sales.Base' }] },
        relations: {
          added: [
            { kind: 'extends', from: REFUND, to: 'building_block|sales.Base' },
            { kind: 'extends', from: REFUND, to: 'building_block|sales.Base' },
          ],
          removed: [{ kind: 'has_input', from: ISSUE, name: 'amount' }],
        },
      }),
    ).toEqual([
      `extends ${REFUND} building_block|sales.Base is there twice`,
      `exposes ${REFUND} ${ISSUE} stays, but one of its ends is removed`,
      'the overview links to module|gone, which nothing holds',
    ]);
  });

  test('reads a link to an operator or an overload whole', () => {
    expect(
      found({
        description:
          '([More](<noesis:behavior|sales.Money.operator >>)), [Add](noesis:behavior|sales.Money.Add(List<int>)) and [Gone](<noesis:module|gone>)',
      }),
    ).toEqual([
      'the overview links to behavior|sales.Money.operator >, which nothing holds',
      'the overview links to behavior|sales.Money.Add(List<int>), which nothing holds',
      'the overview links to module|gone, which nothing holds',
    ]);
  });
});
