import { describe, expect, it } from 'bun:test';
import {
  DesignDocument,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc.ts';
import {
  applyEdit,
  draftErrors,
  canMove,
  draftOfUnit,
  idOfDraft,
  moveDestinationsOf,
  movedIdOf,
  isEditableField,
  UNIT_FIELDS,
  unitNameOf,
  unitsWithin,
  removalsOf,
  rulesTracing,
  unitFromDraft,
  unitOf,
  unitStateOf,
  violationsOf,
} from '../src/features/design-docs/design-doc-edit';

const agent = <const T>(value: T) => ({ value, author: 'agent' as const });

const MODULE = 'module|pay';
const HOLD = 'building_block|pay.Hold';
const SETTLE = 'behavior|pay.Hold.settle';
const LEDGER = 'building_block|pay.Ledger';
const HELD_ONCE = 'rule|pay.held once';

const doc = (): DesignDocumentInput => ({
  id: '2026-10-05-holds',
  name: 'Holds',
  description: '',
  needs: {
    added: [
      {
        id: 'hold-a-card',
        name: agent('Hold a card'),
        stakeholder: agent('Guest'),
        statement: agent('A guest wants the card held.'),
      },
    ],
  },
  modules: {
    added: [{ id: MODULE, name: agent('pay'), definition: agent('') }],
  },
  buildingBlocks: {
    added: [
      {
        id: HOLD,
        name: agent('Hold'),
        type: agent('aggregate'),
        definition: agent('A hold.'),
      },
    ],
    modified: [{ id: LEDGER, definition: agent('Books.') }],
    removed: ['building_block|pay.Old'],
  },
  behaviors: {
    added: [
      {
        id: SETTLE,
        name: agent('settle'),
        definition: agent('Settles.'),
      },
    ],
  },
  rules: {
    added: [
      {
        id: HELD_ONCE,
        name: agent('held once'),
        kind: agent('validation'),
        description: agent('Once.'),
        needs: agent(['hold-a-card']),
      },
    ],
  },
  relations: {
    added: [
      {
        kind: 'has_output',
        from: SETTLE,
        name: 'result',
        to: agent(HOLD),
        cardinality: agent('1'),
      },
      { kind: 'behavior_governs_rule', from: SETTLE, to: HELD_ONCE },
    ],
  },
});

/** The type a slot from `from` named `name` has in what the design adds. */
const slotTypeIn = (doc: DesignDocumentInput, from: string, name: string) => {
  const slot = doc.relations?.added?.find(
    (relation) =>
      relation.from === from && 'name' in relation && relation.name === name,
  );
  return slot !== undefined && 'name' in slot ? slot.to : undefined;
};

describe('the state of a unit', () => {
  it('is where its change set has it', () => {
    expect(unitStateOf(doc(), { kind: 'building_block', id: HOLD })).toBe(
      'added',
    );
    expect(unitStateOf(doc(), { kind: 'building_block', id: LEDGER })).toBe(
      'modified',
    );
    expect(
      unitStateOf(doc(), {
        kind: 'building_block',
        id: 'building_block|pay.Old',
      }),
    ).toBe('removed');
    expect(unitStateOf(doc(), { kind: 'module', id: 'module|other' })).toBe(
      'unchanged',
    );
  });

  it('decides how it is taken out', () => {
    expect(removalsOf('added')).toEqual(['discard']);
    expect(removalsOf('modified')).toEqual(['discard', 'removeFromSystem']);
    expect(removalsOf('removed')).toEqual(['restore']);
    expect(removalsOf('unchanged')).toEqual(['removeFromSystem']);
  });
});

describe('an edit', () => {
  it('discards an added element with what stands under it', () => {
    const next = applyEdit(doc(), {
      op: 'discard',
      ref: { kind: 'module', id: MODULE },
    });
    expect(next.modules?.added).toEqual([]);
    expect(next.buildingBlocks?.added).toEqual([]);
    expect(next.buildingBlocks?.modified).toEqual([]);
    expect(next.buildingBlocks?.removed).toEqual([]);
    expect(next.behaviors?.added).toEqual([]);
  });

  it('discards a modification and leaves what is under it', () => {
    const next = applyEdit(doc(), {
      op: 'discard',
      ref: { kind: 'building_block', id: LEDGER },
    });
    expect(next.buildingBlocks?.modified).toEqual([]);
    expect(next.buildingBlocks?.added).toHaveLength(1);
  });

  it('removes an element from the system, and the design forgets what was under it', () => {
    const next = applyEdit(doc(), {
      op: 'removeFromSystem',
      ref: { kind: 'building_block', id: HOLD },
    });
    expect(next.buildingBlocks?.added).toEqual([]);
    expect(next.buildingBlocks?.removed).toContain(HOLD);
    expect(next.behaviors?.added).toEqual([]);
  });

  it('restores a removed element', () => {
    const next = applyEdit(doc(), {
      op: 'restore',
      ref: { kind: 'building_block', id: 'building_block|pay.Old' },
    });
    expect(next.buildingBlocks?.removed).toEqual([]);
  });

  it('untraces the rules that answered a discarded need', () => {
    expect(rulesTracing(doc(), 'hold-a-card')).toEqual(['held once']);
    const next = applyEdit(doc(), {
      op: 'discard',
      ref: { kind: 'need', id: 'hold-a-card' },
    });
    expect(next.needs?.added).toEqual([]);
    expect(next.rules?.added?.[0]?.needs).toEqual({
      changed: true,
      value: [],
      author: 'human',
    });
  });

  it('writes an element the design left alone as a modification', () => {
    const ref = { kind: 'module', id: 'module|other' } as const;
    const next = applyEdit(doc(), {
      op: 'write',
      ref,
      unit: { id: ref.id, definition: { value: 'Other.', author: 'human' } },
    });
    expect(unitStateOf(next, ref)).toBe('modified');
  });

  it('moves a renamed added element, what is under it and what names it', () => {
    const ref = { kind: 'building_block', id: HOLD } as const;
    const target = { mode: 'edit', ref } as const;
    const original = unitOf(doc(), ref);
    const draft = draftOfUnit(
      'building_block',
      original,
      unitStateOf(doc(), ref),
    );
    draft.fields.name = { written: true, value: 'CardHold' };
    const id = idOfDraft(doc(), target, draft);
    expect(id).toBe('building_block|pay.CardHold');
    const next = applyEdit(doc(), {
      op: 'write',
      ref,
      unit: unitFromDraft('building_block', draft, original, id),
    });
    expect(next.buildingBlocks?.added?.[0]?.id).toBe(id);
    expect(next.behaviors?.added?.[0]?.id).toBe('behavior|pay.CardHold.settle');
    expect(
      slotTypeIn(next, 'behavior|pay.CardHold.settle', 'result'),
    ).toMatchObject({ value: id });
  });
});

describe('a draft', () => {
  it('keeps the author of a field left as it was, and claims a changed one for the human', () => {
    const ref = { kind: 'building_block', id: HOLD } as const;
    const original = unitOf(doc(), ref);
    const draft = draftOfUnit(
      'building_block',
      original,
      unitStateOf(doc(), ref),
    );
    draft.fields.definition = { written: true, value: 'A card hold.' };
    const unit = unitFromDraft('building_block', draft, original, HOLD);
    expect(unit).toMatchObject({
      type: { value: 'aggregate', author: 'agent' },
      definition: { changed: true, value: 'A card hold.', author: 'human' },
      diagram: { changed: false },
    });
    // What the form does not edit stays.
    expect(unit).toMatchObject({ id: HOLD, name: { value: 'Hold' } });
  });

  it('leaves a field the human set back to unchanged', () => {
    const ref = { kind: 'building_block', id: LEDGER } as const;
    const original = unitOf(doc(), ref);
    const draft = draftOfUnit(
      'building_block',
      original,
      unitStateOf(doc(), ref),
    );
    draft.fields.definition = { written: false, value: 'Books.' };
    expect(
      unitFromDraft('building_block', draft, original, LEDGER),
    ).toMatchObject({
      definition: { changed: false },
    });
  });

  it('adds an element the server accepts', () => {
    const target = {
      mode: 'add',
      kind: 'building_block',
      parent: MODULE,
    } as const;
    const draft = draftOfUnit('building_block', null, 'added');
    draft.fields.name = { written: true, value: ' Refund ' };
    draft.fields.type = { written: true, value: 'entity' };
    draft.fields.definition = { written: true, value: 'A refund.' };
    expect(draftErrors(doc(), target, draft)).toEqual({});
    const id = idOfDraft(doc(), target, draft);
    expect(id).toBe('building_block|pay.Refund');
    const next = applyEdit(doc(), {
      op: 'add',
      ref: { kind: 'building_block', id },
      unit: unitFromDraft('building_block', draft, null, id),
    });
    // The fixture's own modifications have no scan to stand on; the new block breaks nothing.
    expect(
      DesignDocument.validateHumanEdited(DesignDocument.parse(next)).filter(
        ({ path }) => path.includes(id),
      ),
    ).toEqual([]);
  });

  it('adds an actor and a manual process by their name and definition alone, in no module', () => {
    for (const [kind, name, collection] of [
      ['actor', 'Clerk', 'actors'],
      ['manual_process', 'Refund a return', 'manualProcesses'],
    ] as const) {
      const target = { mode: 'add', kind, parent: null } as const;
      const draft = draftOfUnit(kind, null, 'added');
      expect(Object.keys(draft.fields)).toEqual(['name', 'definition']);
      draft.fields.name = { written: true, value: ` ${name} ` };
      draft.fields.definition = { written: true, value: 'By hand.' };
      expect(draftErrors(doc(), target, draft)).toEqual({});
      const id = idOfDraft(doc(), target, draft);
      expect(id).toBe(`${kind}|${name}`);
      const next = applyEdit(doc(), {
        op: 'add',
        ref: { kind, id },
        unit: unitFromDraft(kind, draft, null, id),
      });
      expect(next[collection]?.added).toEqual([
        {
          id,
          name: { changed: true, value: name, author: 'human' },
          definition: { changed: true, value: 'By hand.', author: 'human' },
        },
      ]);
      // An element of no module is contained by nothing.
      expect(next.relations).toEqual(doc().relations);
    }
  });

  it('writes the diagram a new element is given, and drops a blank one', () => {
    const draft = draftOfUnit('module', null, 'added');
    draft.fields.name = { written: true, value: 'billing' };
    draft.fields.diagram = { written: true, value: 'flowchart TD\n  A --> B' };
    expect(
      unitFromDraft('module', draft, null, 'module|billing'),
    ).toMatchObject({
      diagram: {
        changed: true,
        value: 'flowchart TD\n  A --> B',
        author: 'human',
      },
    });
    draft.fields.diagram = { written: true, value: '  ' };
    expect(
      unitFromDraft('module', draft, null, 'module|billing'),
    ).toMatchObject({
      diagram: { changed: false },
    });
  });

  it('opens an element the design leaves alone with every field as the model has it', () => {
    const draft = draftOfUnit('module', null, 'unchanged');
    expect(Object.values(draft.fields).every((field) => !field.written)).toBe(
      true,
    );
  });

  it('refuses a name with a separator, a missing type and a taken name', () => {
    const target = {
      mode: 'add',
      kind: 'building_block',
      parent: MODULE,
    } as const;
    const draft = draftOfUnit('building_block', null, 'added');
    draft.fields.name = { written: true, value: 'a.b' };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.name.value': "A name cannot contain '.' or '|'.",
      'fields.type.value': 'Choose a type.',
    });
    draft.fields.name = { written: true, value: 'Hold' };
    draft.fields.type = { written: true, value: 'entity' };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.name.value': 'This design already has this building block here.',
    });
  });

  it("writes a scenario's steps as many as it has, each trimmed, and refuses none or a blank one", () => {
    const target = {
      mode: 'add',
      kind: 'scenario',
      owner: { kind: 'behavior', id: SETTLE, rule: HELD_ONCE },
    } as const;
    const draft = draftOfUnit('scenario', null, 'added');
    // A new scenario starts as the classic three.
    expect(draft.fields.steps?.value.map(({ kind }) => kind)).toEqual([
      'given',
      'when',
      'then',
    ]);
    draft.fields.name = { written: true, value: 'held twice' };
    draft.fields.steps = {
      written: true,
      value: [
        { kind: 'given', text: 'a hold' },
        { kind: 'given', text: ' ' },
        { kind: 'then', text: 'it is refused' },
      ],
    };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.steps.value.1.text': 'Write this step, or remove it.',
    });
    draft.fields.steps = {
      written: true,
      value: [
        { kind: 'given', text: 'a hold ' },
        { kind: 'given', text: 'a second hold' },
        { kind: 'then', text: ' it is refused' },
      ],
    };
    expect(draftErrors(doc(), target, draft)).toEqual({});
    const id = idOfDraft(doc(), target, draft);
    expect(id).toBe('scenario|pay.held once.held twice');
    expect(unitFromDraft('scenario', draft, null, id)).toMatchObject({
      id,
      name: { changed: true, value: 'held twice', author: 'human' },
      steps: {
        value: [
          { kind: 'given', text: 'a hold' },
          { kind: 'given', text: 'a second hold' },
          { kind: 'then', text: 'it is refused' },
        ],
        author: 'human',
      },
    });
    draft.fields.steps = { written: true, value: [] };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.steps.value': 'A scenario needs at least one step.',
    });
  });
});

describe('violations', () => {
  it('fall on the field they name, and the rest are said in words', () => {
    const { fields, rest } = violationsOf(
      { kind: 'building_block', id: LEDGER },
      'modified',
      [
        {
          path: `buildingBlocks.modified[${LEDGER}].type`,
          reason: 'unknownElement',
        },
        {
          path: `buildingBlocks.modified[${LEDGER}]`,
          reason: 'unknownElement',
        },
      ],
    );
    expect(fields).toEqual({
      'fields.type.value': 'The scanned model has no such element.',
    });
    expect(rest).toEqual([
      `The scanned model has no such element. (buildingBlocks.modified[${LEDGER}])`,
    ]);
  });
});

describe('a part', () => {
  const holdRule = {
    kind: 'rule',
    id: HELD_ONCE,
    owner: { kind: 'behavior', id: SETTLE },
  } as const;

  it('is added under a behavior, which then governs it, and goes with the relation when discarded', () => {
    const owner = {
      kind: 'behavior',
      id: 'behavior|pay.Account.post',
    } as const;
    const target = { mode: 'add', kind: 'rule', owner } as const;
    const draft = draftOfUnit('rule', null, 'added');
    draft.fields.name = { written: true, value: 'balanced' };
    draft.fields.kind = { written: true, value: 'validation' };
    draft.fields.description = { written: true, value: 'Debits meet credits.' };
    expect(draftErrors(doc(), target, draft)).toEqual({});
    // A rule is named in the module of the behavior that governs it.
    const id = idOfDraft(doc(), target, draft);
    expect(id).toBe('rule|pay.balanced');
    const ref = { kind: 'rule', id, owner } as const;
    const next = applyEdit(doc(), {
      op: 'add',
      ref,
      unit: unitFromDraft('rule', draft, null, id),
    });
    expect(next.rules?.added).toContainEqual({
      id,
      name: { changed: true, value: 'balanced', author: 'human' },
      kind: { changed: true, value: 'validation', author: 'human' },
      description: {
        changed: true,
        value: 'Debits meet credits.',
        author: 'human',
      },
      needs: { changed: true, value: [], author: 'human' },
      rationale: { changed: false },
    });
    expect(next.relations?.added).toContainEqual({
      kind: 'behavior_governs_rule',
      from: owner.id,
      to: id,
    });
    expect(unitStateOf(next, ref)).toBe('added');
    // Discarding the rule takes the relation that joined it with it.
    const back = applyEdit(next, { op: 'discard', ref });
    expect(back.rules?.added).toEqual(doc().rules?.added);
    expect(back.relations?.added).toEqual(doc().relations?.added);
  });

  it('is added under its rule, which it then illustrates', () => {
    const SCENARIO = 'scenario|pay.held once.twice';
    const ref = {
      kind: 'scenario',
      id: SCENARIO,
      owner: { kind: 'behavior', id: SETTLE, rule: HELD_ONCE },
    } as const;
    const next = applyEdit(doc(), {
      op: 'add',
      ref,
      unit: {
        id: SCENARIO,
        name: { value: 'twice' },
        description: { value: '' },
        steps: {
          value: [
            { kind: 'given', text: 'a hold' },
            { kind: 'when', text: 'it is held again' },
            { kind: 'then', text: 'it is refused' },
          ],
        },
      },
    });
    expect(unitStateOf(next, ref)).toBe('added');
    expect(next.relations?.added).toContainEqual({
      kind: 'scenario_illustrates_rule',
      from: SCENARIO,
      to: HELD_ONCE,
    });
    expect(unitsWithin(next, holdRule)).toBe(1);
    // The rule removed from the system takes its scenarios out of the design.
    const removed = applyEdit(next, { op: 'removeFromSystem', ref: holdRule });
    expect(removed.scenarios?.added).toEqual([]);
    expect(removed.rules?.removed).toEqual([HELD_ONCE]);
  });

  it('takes another id with its name while the design adds it, what names it following', () => {
    // A rule's name is a field of its own, written whatever the design does to it.
    expect(isEditableField(UNIT_FIELDS.rule[0]!, 'modified')).toBe(true);
    const rule = unitOf(doc(), holdRule);
    const draft = draftOfUnit('rule', rule, 'added');
    draft.fields.name = { written: true, value: 'held at most once' };
    const target = { mode: 'edit', ref: holdRule } as const;
    const id = idOfDraft(doc(), target, draft);
    expect(id).toBe('rule|pay.held at most once');
    const next = applyEdit(doc(), {
      op: 'write',
      ref: holdRule,
      unit: unitFromDraft('rule', draft, rule, id),
    });
    expect(unitStateOf(next, { ...holdRule, id })).toBe('added');
    expect(unitStateOf(next, holdRule)).toBe('unchanged');
    expect(next.relations?.added).toContainEqual({
      kind: 'behavior_governs_rule',
      from: SETTLE,
      to: id,
    });
  });

  it('is removed from the system by its relation key, a result by its name and the type the model has', () => {
    const ref = {
      kind: 'result',
      id: 'result',
      owner: { kind: 'behavior', id: 'behavior|pay.Ledger.book' },
    } as const;
    const removed = applyEdit(doc(), {
      op: 'removeFromSystem',
      ref,
      type: HOLD,
    });
    expect(removed.relations?.removed).toEqual([
      {
        kind: 'has_output',
        from: 'behavior|pay.Ledger.book',
        to: HOLD,
        name: 'result',
      },
    ]);
    // The behavior itself is left as the model has it.
    expect(removed.behaviors).toEqual(doc().behaviors);
    expect(unitStateOf(removed, ref)).toBe('removed');
    expect(
      applyEdit(removed, { op: 'restore', ref }).relations?.removed,
    ).toEqual([]);
  });

  it('keeps the parent containing what the design adds, discards and moves', () => {
    const ref = {
      kind: 'building_block',
      id: 'building_block|pay.Fee',
    } as const;
    const relation = {
      kind: 'module_contains_block' as const,
      from: MODULE,
      to: ref.id,
    };
    const added = applyEdit(doc(), {
      op: 'add',
      ref,
      unit: {
        id: ref.id,
        name: agent('Fee'),
        type: agent('value_object'),
        definition: agent('A fee.'),
      },
    });
    expect(added.relations?.added).toContainEqual(relation);
    expect(
      applyEdit(added, { op: 'discard', ref }).relations?.added,
    ).not.toContainEqual(relation);

    // A behavior moved to another block leaves the one and is exposed by the other.
    const settle = { kind: 'behavior', id: SETTLE } as const;
    const moved = applyEdit(
      applyEdit(doc(), {
        op: 'add',
        ref: { kind: 'behavior', id: 'behavior|pay.Hold.release' },
        unit: {
          id: 'behavior|pay.Hold.release',
          name: agent('release'),
          definition: agent('Releases.'),
        },
      }),
      { op: 'move', ref: settle, to: LEDGER },
    );
    const exposed = moved.relations?.added?.filter(
      ({ kind }) => kind === 'exposes',
    );
    expect(exposed).toEqual([
      { kind: 'exposes', from: HOLD, to: 'behavior|pay.Hold.release' },
      { kind: 'exposes', from: LEDGER, to: 'behavior|pay.Ledger.settle' },
    ]);
    // The element the behavior is on is left alone: the relation says it all.
    expect(moved.buildingBlocks?.modified).toEqual(
      doc().buildingBlocks?.modified,
    );
  });

  it('may be an extended type: a relation from its owner, keyed by its target', () => {
    const ref = {
      kind: 'extends',
      id: 'building_block|pay.Lockable',
      owner: { kind: 'building_block', id: HOLD },
    } as const;
    const draft = draftOfUnit('extends', null, 'added');
    draft.fields.ref = { written: true, value: ref.id };
    const target = {
      mode: 'add',
      kind: 'extends',
      owner: ref.owner,
    } as const;
    const id = idOfDraft(doc(), target, draft);
    const next = applyEdit(doc(), {
      op: 'add',
      ref,
      unit: unitFromDraft('extends', draft, null, id, ref.owner),
    });
    expect(next.relations?.added).toContainEqual({
      kind: 'extends',
      from: HOLD,
      to: ref.id,
    });
    expect(unitNameOf(next, ref)).toBe('Lockable');
    // Taking it out leaves the type it extended in the design.
    const discarded = applyEdit(next, { op: 'discard', ref });
    expect(discarded.relations?.added).toEqual(doc().relations?.added);
    expect(discarded.buildingBlocks).toEqual(doc().buildingBlocks);
  });

  it('may be a property: a has_state relation from its block, typed and counted', () => {
    const owner = { kind: 'building_block', id: LEDGER } as const;
    const target = { mode: 'add', kind: 'property', owner } as const;
    const draft = draftOfUnit('property', null, 'added');
    expect(draft.fields.cardinality?.value).toBe('1');
    draft.fields.name = { written: true, value: 'entries' };
    draft.fields.ref = { written: true, value: HOLD };
    draft.fields.cardinality = { written: true, value: '*' };
    expect(draftErrors(doc(), target, draft)).toEqual({});
    const id = idOfDraft(doc(), target, draft);
    const ref = { kind: 'property', id, owner } as const;
    const next = applyEdit(doc(), {
      op: 'add',
      ref,
      unit: unitFromDraft('property', draft, null, id, owner),
    });
    expect(next.relations?.added).toContainEqual({
      kind: 'has_state',
      from: LEDGER,
      name: 'entries',
      to: { changed: true, value: HOLD, author: 'human' },
      cardinality: { changed: true, value: '*', author: 'human' },
    });
    expect(unitStateOf(next, ref)).toBe('added');
    // The block it is on is left alone.
    expect(next.buildingBlocks).toEqual(doc().buildingBlocks);
    // A second one of that name is refused.
    expect(draftErrors(next, target, draft)).toEqual({
      'fields.name.value': 'This design already has this property here.',
    });
  });

  it('may be an input, placed after the last the design gives the behavior', () => {
    const owner = { kind: 'behavior', id: SETTLE } as const;
    const add = (doc: DesignDocumentInput, name: string) => {
      const draft = draftOfUnit('parameter', null, 'added');
      draft.fields.name = { written: true, value: name };
      draft.fields.ref = { written: true, value: 'primitive|decimal' };
      return applyEdit(doc, {
        op: 'add',
        ref: { kind: 'parameter', id: name, owner },
        unit: unitFromDraft('parameter', draft, null, name, owner),
      });
    };
    const next = add(add(doc(), 'amount'), 'fee');
    const inputs = next.relations?.added?.filter(
      ({ kind }) => kind === 'has_input',
    );
    expect(inputs).toMatchObject([
      { name: 'amount', position: { value: 1 } },
      { name: 'fee', position: { value: 2 } },
    ]);
    // Rewritten, an input keeps its place.
    const ref = { kind: 'parameter', id: 'amount', owner } as const;
    const original = unitOf(next, ref);
    const draft = draftOfUnit('parameter', original, 'added');
    draft.fields.cardinality = { written: true, value: '0..1' };
    const rewritten = applyEdit(next, {
      op: 'write',
      ref,
      unit: unitFromDraft('parameter', draft, original, 'amount', owner),
    });
    expect(unitOf(rewritten, ref)).toMatchObject({
      position: { value: 1 },
      cardinality: { value: '0..1', author: 'human' },
    });
  });

  it('names an output by its type', () => {
    expect(
      unitNameOf(doc(), {
        kind: 'result',
        id: 'result',
        owner: { kind: 'behavior', id: SETTLE },
      }),
    ).toBe('Hold');
  });

  it('has the violations on a relation laid on its fields', () => {
    const { fields, rest } = violationsOf(
      {
        kind: 'result',
        id: 'result',
        owner: { kind: 'behavior', id: SETTLE },
      },
      'added',
      [
        {
          path: `relations.added[has_output|${SETTLE}|#result].to`,
          reason: 'unknownRelationEnd',
        },
      ],
    );
    expect(fields).toEqual({
      'fields.ref.value':
        'Neither this design nor the scanned model has this element.',
    });
    expect(rest).toEqual([]);
  });

  it('is refused without a kind, or under a name its module has already', () => {
    const owner = { kind: 'behavior', id: SETTLE } as const;
    const target = { mode: 'add', kind: 'rule', owner } as const;
    const draft = draftOfUnit('rule', null, 'added');
    draft.fields.name = { written: true, value: 'fast' };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.kind.value': 'Choose a kind.',
    });
    draft.fields.name = { written: true, value: 'held once' };
    draft.fields.kind = { written: true, value: 'post' };
    expect(draftErrors(doc(), target, draft)).toEqual({
      'fields.name.value': 'This design already has this rule here.',
    });
  });

  it('has the violations on it laid on its fields', () => {
    const { fields } = violationsOf(holdRule, 'added', [
      {
        path: `rules.added[${HELD_ONCE}].needs[gone]`,
        reason: 'unknownNeed',
      },
    ]);
    expect(fields).toEqual({
      'fields.needs.value': 'It answers a need this design does not state.',
    });
  });
});

describe('moving an element', () => {
  const hold = { kind: 'building_block', id: HOLD } as const;

  it('is for one the design adds', () => {
    expect(canMove(doc(), hold)).toBe(true);
    expect(canMove(doc(), { kind: 'building_block', id: LEDGER })).toBe(false);
    expect(
      moveDestinationsOf(doc(), { kind: 'building_block', id: LEDGER }),
    ).toEqual([]);
  });

  it('goes where a parent of its kind stands, never where it is', () => {
    const next = applyEdit(doc(), {
      op: 'add',
      ref: { kind: 'module', id: 'module|refunds' },
      unit: { id: 'module|refunds', name: { value: 'refunds' } },
    });
    expect(moveDestinationsOf(next, hold)).toEqual(['module|refunds']);
    // A root module may go into another module, not to the top it is at.
    expect(
      moveDestinationsOf(next, { kind: 'module', id: 'module|refunds' }),
    ).toEqual([MODULE]);
  });

  it('takes what is under it and what names it along', () => {
    const next = applyEdit(doc(), {
      op: 'move',
      ref: hold,
      to: 'module|refunds',
    });
    const moved = movedIdOf(hold, 'module|refunds');
    expect(moved).toBe('building_block|refunds.Hold');
    expect(next.buildingBlocks?.added?.[0]?.id).toBe(moved);
    expect(next.behaviors?.added?.[0]?.id).toBe('behavior|refunds.Hold.settle');
    expect(
      slotTypeIn(next, 'behavior|refunds.Hold.settle', 'result'),
    ).toMatchObject({ value: moved });
  });

  it('brings a submodule to the top', () => {
    const child = { kind: 'module', id: 'module|pay.cards' } as const;
    const next = applyEdit(
      applyEdit(doc(), {
        op: 'add',
        ref: child,
        unit: { id: child.id, name: { value: 'cards' } },
      }),
      { op: 'move', ref: child, to: null },
    );
    expect(unitStateOf(next, { kind: 'module', id: 'module|cards' })).toBe(
      'added',
    );
    expect(
      moveDestinationsOf(next, { kind: 'module', id: 'module|cards' }),
    ).toEqual([MODULE]);
  });
});
