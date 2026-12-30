import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import {
  decisionOf,
  problemOf,
} from '#backend/app/design-docs/apply-design-doc';
import type { DesignChanges } from '#backend/app/design-docs/design-doc';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { relationKeyOf } from '#backend/app/system-model/relation-key';
import {
  Decision,
  DecisionShapesElementRelation,
  DecisionSolvesProblemRelation,
  Problem,
  type SystemModel,
} from '#backend/app/system-model/system-model';

const DecisionRelation = z.discriminatedUnion('kind', [
  DecisionSolvesProblemRelation,
  DecisionShapesElementRelation,
]);
type DecisionRelation = z.infer<typeof DecisionRelation>;

const Entries = z.strictObject({
  problems: z.array(Problem).default([]),
  decisions: z.array(Decision).default([]),
  relations: z
    .array(DecisionRelation)
    .default([])
    .describe(
      'Which problems the decisions solve and which elements they shape. An element may be missing from the newest scan, e.g. while it is only designed.',
    ),
});
type Entries = z.infer<typeof Entries>;

const Overwritten = Entries.extend({
  change: ChangeId,
  designDoc: DesignDocId,
}).describe(
  'What one design document modified, removed or added over, as it was before, so that the document can take its changes back.',
);
type Overwritten = z.infer<typeof Overwritten>;

const problemsAndDecisionsSchema = Entries.extend({
  overwritten: z.array(Overwritten).default([]),
}).describe(
  'The problems the system should solve and the decisions made about it: graph/problems-and-decisions.json, one for the repository. Written when a design document is saved, whether it is implemented or not, and untouched by scans.',
);

export type ProblemsAndDecisions = z.infer<typeof problemsAndDecisionsSchema>;
export const ProblemsAndDecisions = Object.assign(problemsAndDecisionsSchema, {
  none: (): ProblemsAndDecisions => problemsAndDecisionsSchema.parse({}),
});

export interface DesignDocPlace {
  change: ChangeId;
  designDoc: DesignDocId;
}

export function withDesignDoc(
  known: ProblemsAndDecisions,
  place: DesignDocPlace,
  before: DesignChanges | null,
  after: DesignChanges | null,
): ProblemsAndDecisions {
  const own = known.overwritten.find((one) => isOf(one, place));
  const others = known.overwritten.filter((one) => !isOf(one, place));
  const revise = <Entry>(
    entriesOf: (entries: Entries) => Entry[],
    writesOf: (design: DesignChanges) => Writes<Entry>,
    keyOf: (entry: Entry) => string,
  ) =>
    revised({
      now: entriesOf(known),
      own: own === undefined ? [] : entriesOf(own),
      others: others.map(entriesOf),
      before: before === null ? new Map() : writesOf(before),
      after: after === null ? new Map() : writesOf(after),
      keyOf,
    });
  const problems = revise(
    (entries) => entries.problems,
    (design) => elementWrites(design.problems, problemOf),
    ({ id }) => id,
  );
  const decisions = revise(
    (entries) => entries.decisions,
    (design) => elementWrites(design.decisions, decisionOf),
    ({ id }) => id,
  );
  const relations = revise(
    (entries) => entries.relations,
    relationWrites,
    relationKeyOf,
  );
  return {
    problems: problems.now,
    decisions: decisions.now,
    relations: relations.now,
    overwritten: [
      ...others.map((one, index) => ({
        ...one,
        problems: problems.others[index]!,
        decisions: decisions.others[index]!,
        relations: relations.others[index]!,
      })),
      {
        ...place,
        problems: problems.own,
        decisions: decisions.own,
        relations: relations.own,
      },
    ].filter(holdsAny),
  };
}

export const withoutChange = (
  known: ProblemsAndDecisions,
  change: ChangeId,
): ProblemsAndDecisions => ({
  ...known,
  overwritten: known.overwritten.filter((one) => one.change !== change),
});

export function joinedTo(
  model: SystemModel,
  { problems, decisions, relations }: ProblemsAndDecisions,
): SystemModel {
  const joined = { ...model, problems, decisions };
  const ids = new Set(
    Object.values(joined).flatMap((part) =>
      Array.isArray(part)
        ? part.flatMap((item) => ('id' in item ? [String(item.id)] : []))
        : [],
    ),
  );
  return {
    ...joined,
    relations: [
      ...model.relations,
      ...relations.filter(({ from, to }) => ids.has(from) && ids.has(to)),
    ],
  };
}

export const holdsAny = ({ problems, decisions, relations }: Entries) =>
  problems.length + decisions.length + relations.length > 0;

const isOf = (one: Overwritten, { change, designDoc }: DesignDocPlace) =>
  one.change === change && one.designDoc === designDoc;

interface Write<Entry> {
  says: string;
  over: (base: Entry | undefined) => Entry | undefined;
}

type Writes<Entry> = ReadonlyMap<string, Write<Entry>>;

function elementWrites<Item extends { id: string }, Entry>(
  changes: { added: Item[]; modified: Item[]; removed: string[] },
  apply: (item: Item, base: Entry | undefined) => Entry,
): Writes<Entry> {
  return new Map([
    ...[...changes.added, ...changes.modified].map(
      (item) =>
        [
          item.id,
          {
            says: JSON.stringify(item),
            over: (base: Entry | undefined) => apply(item, base),
          },
        ] as const,
    ),
    ...changes.removed.map((id) => [id, removal<Entry>()] as const),
  ]);
}

function relationWrites({
  relations: { added, modified, removed },
}: DesignChanges): Writes<DecisionRelation> {
  return new Map([
    ...[...added, ...modified]
      .filter(isDecisionRelation)
      .map(
        (relation) =>
          [
            relationKeyOf(relation),
            { says: 'related', over: () => relation },
          ] as const,
      ),
    ...removed
      .filter(isDecisionRelation)
      .map((key) => [relationKeyOf(key), removal<DecisionRelation>()] as const),
  ]);
}

const isDecisionRelation = <Kinded extends { kind: string }>(
  relation: Kinded,
): relation is Extract<Kinded, { kind: DecisionRelation['kind'] }> =>
  relation.kind === 'decision_solves_problem' ||
  relation.kind === 'decision_shapes_element';

const removal = <Entry>(): Write<Entry> => ({
  says: 'removed',
  over: () => undefined,
});

function revised<Entry>({
  now,
  own,
  others,
  before,
  after,
  keyOf,
}: {
  now: Entry[];
  own: Entry[];
  others: Entry[][];
  before: Writes<Entry>;
  after: Writes<Entry>;
  keyOf: (entry: Entry) => string;
}): { now: Entry[]; own: Entry[]; others: Entry[][] } {
  const byKey = (entries: Entry[]) =>
    new Map(entries.map((entry) => [keyOf(entry), entry]));
  const current = byKey(now);
  const overwritten = byKey(own);
  const overwrittenByOthers = others.map(byKey);
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const was = before.get(key);
    const will = after.get(key);
    if (was?.says === will?.says) continue;
    const base = was === undefined ? current.get(key) : overwritten.get(key);
    const entry = will === undefined ? base : will.over(base);
    const above =
      was !== undefined && base === undefined
        ? overwrittenByOthers.filter((entries) => entries.has(key))
        : [];
    for (const entries of above) put(entries, key, entry);
    if (will !== undefined || above.length === 0) put(current, key, entry);
    put(overwritten, key, will === undefined ? undefined : base);
  }
  return {
    now: [...current.values()],
    own: [...overwritten.values()],
    others: overwrittenByOthers.map((entries) => [...entries.values()]),
  };
}

function put<Entry>(
  entries: Map<string, Entry>,
  key: string,
  entry: Entry | undefined,
): void {
  if (entry === undefined) entries.delete(key);
  else entries.set(key, entry);
}
