import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { ChangeId } from '#backend/app/changes/change-id';
import {
  DesignDocumentContent,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc';
import type { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { InvalidDesignDocError } from '#backend/app/design-docs/invalid-design-doc-error';
import { modelOf } from '../support/system-model-of';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';
const REFUND = 'building_block|sales.orders.Refund';
const SLOW = 'problem|Refunds take days';
const COSTLY = 'problem|Refunds cost too much';
const BY_LINE = 'decision|Refund by line';

type Content = Partial<Omit<DesignDocumentInput, 'id'>>;

const problem = (id: string, definition = 'A customer waits days.') => ({
  id,
  name: { value: id.slice(id.indexOf('|') + 1) },
  stakeholder: { value: 'Support agents' },
  definition: { value: definition },
});
const decision = {
  id: BY_LINE,
  name: { value: 'Refund by line' },
  circumstances: { value: 'Most returns are of a single line.' },
  options: { value: [{ name: 'By line', description: 'Fits returns.' }] },
  choice: { value: { option: 'By line', rationale: 'Less waiting.' } },
};
const solves = {
  kind: 'decision_solves_problem' as const,
  from: BY_LINE,
  to: SLOW,
};
const shapes = (to: string) => ({
  kind: 'decision_shapes_element' as const,
  from: BY_LINE,
  to,
});
const slowSolvedByLine: Content = {
  problems: { added: [problem(SLOW)] },
  decisions: { added: [decision] },
  relations: { added: [solves, shapes(ORDER)] },
};

let t: TestNoesis;
let change: ChangeId;

beforeEach(async () => {
  t = await testNoesis();
  change = await t.writeChange('2026-01-01-refunds');
});

afterEach(() => t.cleanup());

const contentOf = (content: Content) =>
  DesignDocumentContent.parse({ name: 'Refunds', description: '', ...content });

const create = async (content: Content, into = change) =>
  (
    await t.createDesignDocInChange.handle({
      change: into,
      designDoc: contentOf(content),
    })
  ).id;

const update = (id: DesignDocId, content: Content) =>
  t.updateDesignDocInChange.handle({
    change,
    id,
    designDoc: contentOf(content),
    writer: 'agent',
  });

const scan = (blocks: string[], patch: object = {}) =>
  new SystemModelsFileRepository(t.noesis).save({
    ...modelOf(blocks, [], []),
    ...patch,
  });

async function known() {
  const model = (await t.findNewestSystemModel.handle())!;
  return {
    problems: model.problems.map(({ id, definition }) => [id, definition]),
    decisions: model.decisions.map(({ id }) => id),
    relations: model.relations
      .filter(({ from }) => from.startsWith('decision|'))
      .map(({ to }) => to),
  };
}

describe('The problems and decisions of the system', () => {
  it('are known as soon as a design document stating them is saved, though it is not implemented', async () => {
    await scan([ORDER]);
    await create(slowSolvedByLine);

    expect<unknown>(await known()).toEqual({
      problems: [[SLOW, 'A customer waits days.']],
      decisions: [BY_LINE],
      relations: [SLOW, ORDER],
    });
  });

  it('survive the next scan', async () => {
    await scan([ORDER]);
    await create(slowSolvedByLine);
    const before = await known();
    await scan([ORDER], {
      id: '01a0d22e-0000-7000-8000-000000000000',
      scanned_at: '2030-01-01T00:00:00.000Z',
    });

    expect((await t.findNewestSystemModel.handle())?.scanned_at).toStartWith(
      '2030',
    );
    expect<unknown>(await known()).toEqual(before);
  });

  it('join an earlier scan too', async () => {
    await scan([ORDER]);
    const { id } = (await t.findNewestSystemModel.handle())!;
    await create(slowSolvedByLine);

    const model = await t.findSystemModel.handle({ id });
    expect<unknown>(model.decisions.map(({ id }) => id)).toEqual([BY_LINE]);
  });

  it('are kept before the first scan, and join it', async () => {
    await create({
      problems: { added: [problem(SLOW)] },
      decisions: { added: [decision] },
      relations: { added: [solves] },
    });
    expect(await t.findNewestSystemModel.handle()).toBeNull();
    await scan([ORDER]);

    expect<unknown>((await known()).decisions).toEqual([BY_LINE]);
  });

  it('leave out what a decision shapes until a scan finds it', async () => {
    await scan([ORDER]);
    await create({
      ...slowSolvedByLine,
      buildingBlocks: {
        added: [
          {
            id: REFUND,
            name: { value: 'Refund' },
            type: { value: 'aggregate' },
            definition: { value: 'Money back.' },
          },
        ],
      },
      relations: {
        added: [
          {
            kind: 'module_contains_block',
            from: 'module|sales.orders',
            to: REFUND,
          },
          solves,
          shapes(REFUND),
        ],
      },
    });
    expect<unknown>((await known()).relations).toEqual([SLOW]);

    await scan([ORDER, REFUND]);
    expect<unknown>((await known()).relations).toEqual([SLOW, REFUND]);
  });

  it('are what a later design document builds on, before any scan too', async () => {
    await create({ problems: { added: [problem(SLOW)] } });
    await create({
      decisions: { added: [decision] },
      relations: { added: [solves] },
    });
    await scan([]);

    expect<unknown>((await known()).relations).toEqual([SLOW]);
  });

  it('follow the edits of the design document that states them', async () => {
    await scan([ORDER]);
    const id = await create(slowSolvedByLine);
    await update(id, {
      problems: { added: [problem(SLOW, 'A customer waits weeks.')] },
    });
    expect<unknown>(await known()).toEqual({
      problems: [[SLOW, 'A customer waits weeks.']],
      decisions: [],
      relations: [],
    });

    await update(id, {});
    expect<unknown>((await known()).problems).toEqual([]);
  });

  it('come back as they were when a design document takes back a change or a removal', async () => {
    await scan([ORDER]);
    await create({ problems: { added: [problem(SLOW), problem(COSTLY)] } });
    const original = await known();
    const changing: Content = {
      problems: {
        modified: [{ id: SLOW, definition: { value: 'Weeks.' } }],
        removed: [COSTLY],
      },
    };
    const id = await create(changing);
    expect<unknown>((await known()).problems).toEqual([[SLOW, 'Weeks.']]);

    await update(id, { ...changing, implemented: true });
    expect<unknown>((await known()).problems).toEqual([[SLOW, 'Weeks.']]);

    await update(id, {});
    expect(
      (await known()).problems.toSorted((a, b) => (a[0]! > b[0]! ? -1 : 1)),
    ).toEqual(original.problems.toSorted((a, b) => (a[0]! > b[0]! ? -1 : 1)));
  });

  it('stay while another design document still states them', async () => {
    await scan([ORDER]);
    const first = await create(slowSolvedByLine);
    const second = await create(slowSolvedByLine);

    await update(first, {});
    expect<unknown>((await known()).decisions).toEqual([BY_LINE]);

    await update(second, {});
    expect<unknown>(await known()).toEqual({
      problems: [],
      decisions: [],
      relations: [],
    });
  });

  it("keep a later design document's change when the one that stated them is saved again", async () => {
    await scan([ORDER]);
    const first = await create(slowSolvedByLine);
    await create({
      problems: { modified: [{ id: SLOW, definition: { value: 'Weeks.' } }] },
    });
    await update(first, { ...slowSolvedByLine, implemented: true });

    expect<unknown>((await known()).problems).toEqual([[SLOW, 'Weeks.']]);
  });

  it('stay when the change that stated them is deleted', async () => {
    await scan([ORDER]);
    await create(slowSolvedByLine);
    const before = await known();
    await t.deleteChange.handle({ id: change });

    expect<unknown>(await known()).toEqual(before);
  });

  it('are all kept when several design documents are saved at once', async () => {
    await scan([ORDER]);
    await Promise.all(
      ['a', 'b', 'c'].map((name) =>
        create({ problems: { added: [problem(`problem|${name}`)] } }),
      ),
    );

    expect((await known()).problems).toHaveLength(3);
  });

  it('are not touched by the design buffer', async () => {
    await scan([ORDER]);
    await t.updateDesignBuffer.handle({
      buffer: contentOfBuffer(slowSolvedByLine),
      writer: 'agent',
    });

    expect<unknown>((await known()).problems).toEqual([]);
  });

  it('refuse to be changed when nothing states them', async () => {
    await scan([ORDER]);
    const refusal = await create({ problems: { removed: [SLOW] } }).catch(
      (error: unknown) => error,
    );

    expect(refusal).toBeInstanceOf(InvalidDesignDocError);
    expect((refusal as InvalidDesignDocError).violations).toEqual([
      { path: `problems.removed[${SLOW}]`, reason: 'unknownElement' },
    ]);
  });

  it('are marked as the design document adds them in its overlay, though the graph holds them already', async () => {
    await scan([ORDER]);
    const id = await create(slowSolvedByLine);
    const { model, changes } = await t.findDesignDocOverlay.handle({
      change,
      id,
    });

    expect(changes[SLOW]).toBe('added');
    expect(model.problems).toHaveLength(1);
    expect(
      model.relations.filter(({ kind }) => kind === 'decision_solves_problem'),
    ).toHaveLength(1);
  });
});

function contentOfBuffer(content: Content) {
  const {
    name: _name,
    description: _description,
    implemented: _implemented,
    ...changes
  } = contentOf(content);
  return changes;
}
