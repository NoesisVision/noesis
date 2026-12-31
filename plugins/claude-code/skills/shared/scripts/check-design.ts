import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  type FileElement,
  type FileRelation,
  type ModelFile,
  modelFileOf,
  readModelFile,
  relationKeyOf,
} from './model-file';

const ILLUSTRATES = new Set([
  'scenario_illustrates_rule',
  'scenario_illustrates_manual_process',
]);

const GOVERNS = new Set(['behavior_governs_rule', 'process_governs_rule']);

const SHARED_WITH_DESIGNS = /^(?:problem|decision)\|/;

const KIND_ROW = /^\| `(?!kind`)(\w+)`\s*\|([^|]*)\|\s*([^|]*?)\s*\|$/gm;

const TEXTS = ['definition', 'description'];

const OPEN_QUESTION = /Open question: (.+)/g;

const QUESTION_END = /(?<=\?)\s+/;

const BEFORE_SAVING =
  'Before you save: is anything above, also what you made of the last answers, a detail the user has neither said nor been shown? Show it first, and do not report it as their answer.';

/** Parentheses with up to two more levels inside, as an overload's parameter types have them. */
const parenthesized = (excluded: string) =>
  String.raw`\((?:[^()${excluded}]|\((?:[^()${excluded}]|\([^()${excluded}]*\))*\))*\)`;

/** An id may hold `>` and parentheses itself: `operator >`, `Add(List<int>)`. */
const BRACKETED = String.raw`<noesis:((?:[^()>\n]|>(?!\))|${parenthesized(String.raw`\n`)})+|[^>\n]+)>`;
const BARE = String.raw`noesis:((?:[^()\s]|${parenthesized(String.raw`\s`)})+|[^)\s]+)`;

const LINK = new RegExp(String.raw`\]\((?:${BRACKETED}|${BARE})\)`, 'g');

export function checkDesign(design: ModelFile, model: ModelFile): string[] {
  const added = design.elements.filter(({ mark }) => mark === 'added');
  const removed = new Set(
    design.elements
      .filter(({ mark }) => mark === 'removed')
      .map(({ id }) => id),
  );
  const inModel = new Set(model.elements.map(({ id }) => id));
  const merged = mergedRelations(design.relations, model.relations);
  const illustrated = endsOf(merged, ILLUSTRATES, 'to');
  const illustrating = endsOf(merged, ILLUSTRATES, 'from');
  const governed = endsOf(merged, GOVERNS, 'to');
  const standing = new Set(
    [...inModel, ...added.map(({ id }) => id)].filter((id) => !removed.has(id)),
  );

  return [
    ...added.flatMap(({ id }) => [
      ...(inModel.has(id) && !SHARED_WITH_DESIGNS.test(id)
        ? [`${id} is added, but the model has it`]
        : []),
      ...(/^(?:rule|manual_process)\|/.test(id) && !illustrated.has(id)
        ? [`${id} has no scenario`]
        : []),
      ...(id.startsWith('rule|') && !governed.has(id)
        ? [`${id} is governed by nothing`]
        : []),
      ...(id.startsWith('scenario|') && !illustrating.has(id)
        ? [`${id} illustrates nothing`]
        : []),
    ]),
    ...withoutText(added),
    ...repeated(design.relations),
    ...merged
      .filter(({ from, to }) => removed.has(from) || removed.has(to))
      .map(
        (relation) =>
          `${relationKeyOf(relation)} stays, but one of its ends is removed`,
      ),
    ...design.relations
      .filter(({ mark }) => mark !== 'removed')
      .flatMap((relation) =>
        [relation.from, relation.to]
          .filter((end) => end !== undefined && !end.startsWith('primitive|'))
          .filter((end) => !standing.has(end) && !removed.has(end))
          .map(
            (end) =>
              `${relationKeyOf(relation)} refers to ${end}, which neither the design nor the model has`,
          ),
      ),
    ...misnumbered(design.relations, merged),
    ...linksOf(design.description)
      .filter((id) => !standing.has(id) && !removed.has(id))
      .map((id) => `the overview links to ${id}, which nothing holds`),
  ];
}

export function questionsByKind(modelling: string): Map<string, string> {
  return new Map(
    [...modelling.matchAll(KIND_ROW)].map(([, kind = '', , ask = '']) => [
      kind,
      ask,
    ]),
  );
}

export function openQuestions({ description, elements }: ModelFile): string {
  const texts = [
    description,
    ...elements.flatMap(({ fields }) =>
      Object.values(fields).filter((value) => typeof value === 'string'),
    ),
  ];
  const open = texts.flatMap((text) =>
    [...text.matchAll(OPEN_QUESTION)].map(([, question]) => `- ${question}`),
  );
  return [
    'Is each "I don\'t know" of the user, whole or half, one of these open questions?',
    ...(open.length === 0 ? ['- none is written down'] : open),
  ].join('\n');
}

export function rulesToTrace(
  { elements }: ModelFile,
  questions: ReadonlyMap<string, string>,
): string {
  const added = elements.filter(({ mark }) => mark === 'added');
  const rules = added.filter(({ id }) => id.startsWith('rule|'));
  if (rules.length === 0) return '';
  const lineOf = ({ id, fields }: FileElement) => {
    const scenarios = added
      .filter((each) => each.id.startsWith(`scenario|${pathOf(id)}.`))
      .map((each) => each.id.slice(`scenario|${pathOf(id)}.`.length));
    return [
      `- ${String(fields.name)}: ${String(fields.description)}`,
      ...(scenarios.length === 0
        ? []
        : [`  shown by: ${scenarios.join('; ')}`]),
    ].join('\n');
  };
  const kinds = [...new Set(rules.map(({ fields }) => String(fields.kind)))];
  return [
    'Which answer, source or model element says each of these, and answers every question of its kind for it? Where there is none, in full or in part, it is your reading or a question you have not asked:',
    ...kinds.map((kind) =>
      [
        `${kind}:`,
        ...(questions.get(kind) ?? '')
          .split(QUESTION_END)
          .filter((question) => question !== '')
          .map((question) => `  ${question}`),
        ...rules
          .filter(({ fields }) => String(fields.kind) === kind)
          .map(lineOf),
      ].join('\n'),
    ),
  ].join('\n\n');
}

function withoutText(added: readonly FileElement[]): string[] {
  return TEXTS.flatMap((field) => {
    const empty = added.filter(({ fields }) => fields[field] === '');
    return empty.length === 0
      ? []
      : [`empty ${field}: ${empty.map(({ id }) => id).join(', ')}`];
  });
}

const pathOf = (id: string) => id.slice(id.indexOf('|') + 1);

function mergedRelations(
  changes: readonly FileRelation[],
  model: readonly FileRelation[],
): FileRelation[] {
  const merged = new Map(model.map((each) => [relationKeyOf(each), each]));
  for (const change of changes) {
    const key = relationKeyOf(change);
    if (change.mark === 'removed') merged.delete(key);
  }
  for (const change of changes) {
    if (change.mark === 'removed') continue;
    const key = relationKeyOf(change);
    const given = Object.fromEntries(
      Object.entries(change).filter(([, value]) => value !== undefined),
    );
    merged.set(key, { ...merged.get(key), ...given } as FileRelation);
  }
  return [...merged.values()];
}

function endsOf(
  relations: readonly FileRelation[],
  kinds: ReadonlySet<string>,
  end: 'from' | 'to',
): Set<string> {
  return new Set(
    relations.filter(({ kind }) => kinds.has(kind)).map((each) => each[end]),
  );
}

function repeated(relations: readonly FileRelation[]): string[] {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const relation of relations) {
    if (relation.mark === 'removed') continue;
    const key = relationKeyOf(relation);
    if (seen.has(key)) twice.add(key);
    seen.add(key);
  }
  return [...twice].map((key) => `${key} is there twice`);
}

function misnumbered(
  changes: readonly FileRelation[],
  merged: readonly FileRelation[],
): string[] {
  const touched = new Set(
    changes.filter(({ kind }) => kind === 'has_input').map(({ from }) => from),
  );
  return [...touched].flatMap((behavior) => {
    const positions = merged
      .filter(({ kind, from }) => kind === 'has_input' && from === behavior)
      .map(({ position }) => position ?? 0)
      .toSorted((a, b) => a - b);
    return positions.every((position, index) => position === index + 1)
      ? []
      : [
          `the inputs of ${behavior}, with those the model has, are numbered ${positions.join(', ')}`,
        ];
  });
}

function linksOf(text: string): string[] {
  return [
    ...new Set(
      [...text.matchAll(LINK)].map(
        ([, spaced, plain]) => spaced ?? plain ?? '',
      ),
    ),
  ];
}

if (import.meta.main) {
  try {
    const [design, model, ...rest] = process.argv.slice(2);
    if (design === undefined || rest.length > 0) {
      throw new Error(
        'Usage: check-design.ts <design-working-file.json> [<system-model-working-file.json>]',
      );
    }
    const draft = await readModelFile(design);
    const found = checkDesign(
      draft,
      model === undefined ? modelFileOf({}) : await readModelFile(model),
    );
    const report = `${design.replace(/\.json$/, '')}.check.txt`;
    await writeFile(
      report,
      `${[
        found.length === 0 ? 'No mistakes found.' : found.join('\n'),
        openQuestions(draft),
        rulesToTrace(
          draft,
          questionsByKind(
            await readFile(join(import.meta.dir, '../modelling.md'), 'utf8'),
          ),
        ),
        BEFORE_SAVING,
      ]
        .join('\n\n')
        .trim()}\n`,
    );
    console.log(
      `Mistakes found: ${found.length}. Read all of ${report}: the mistakes, the open questions and the rules to trace.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
