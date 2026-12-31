import { parseArgs } from 'node:util';
import {
  type FileElement,
  type FileRelation,
  type ModelFile,
  readModelFile,
} from './model-file';

const SHOWN_WHOLE = 60;
const SHOWN_WITH_DIAGRAMS = 5;
const WHOLE_LENGTH = 20_000;
const IDS_LENGTH = 5_000;
const PLACES_LISTED = 20;

const CONTAINS = new Set([
  'module_contains_module',
  'module_contains_block',
  'layer_contains_block',
  'unit_contains_module',
  'system_contains_unit',
]);

const PLAIN_FIELDS = [
  'stakeholder',
  'definition',
  'description',
  'rationale',
  'circumstances',
];

export interface Search {
  find: string[];
  kinds: string[];
  within: string;
}

export function describeElements(
  file: ModelFile,
  { find = [], kinds = [], within = '' }: Partial<Search> = {},
): string {
  const wanted = find.map((text) => text.toLowerCase());
  const ofKinds = file.elements.filter((element) => isOfKind(element, kinds));
  if (ofKinds.length === 0 && file.elements.length > 0)
    return `No element is of the kind ${kinds.join(' or ')}. Kinds here: ${countsOf(file.elements.map(kindOf))}.`;
  const found = bestFirst(
    ofKinds.filter((element) => isWithin(element, within)),
    wanted,
  );
  if (found.length === 0)
    return `No element ${within === '' ? '' : `within ${within} `}holds any of these texts.`;
  const relations = relationsByEnd(file.relations);
  const isAll = wanted.length + kinds.length === 0 && within === '';
  const overview = isAll && file.description !== '' ? [file.description] : [];
  const described = found
    .slice(0, SHOWN_WHOLE)
    .map((element) =>
      describe(
        element,
        relations.get(element.id) ?? [],
        found.length <= SHOWN_WITH_DIAGRAMS,
      ),
    );
  const whole = fitting([...overview, ...described], WHOLE_LENGTH);
  const shown = Math.max(whole.length - overview.length, 0);
  const rest = found.slice(shown);
  return [
    ...(rest.length === 0
      ? []
      : [waysToNarrow(found, within, wanted.length > 0)]),
    ...whole,
    ...idsOf(rest),
  ].join('\n\n');
}

function isOfKind(element: FileElement, kinds: readonly string[]): boolean {
  const own = [element.id.slice(0, element.id.indexOf('|')), kindOf(element)];
  return kinds.length === 0 || kinds.some((kind) => own.includes(kind));
}

function kindOf({ id, fields }: FileElement): string {
  const kind = id.slice(0, id.indexOf('|'));
  return kind === 'building_block' && typeof fields.type === 'string'
    ? fields.type
    : kind;
}

function isWithin({ id }: FileElement, within: string): boolean {
  const path = pathOf(id).toLowerCase();
  const outer = pathOf(within).toLowerCase();
  return outer === '' || path === outer || path.startsWith(`${outer}.`);
}

function bestFirst(
  elements: readonly FileElement[],
  wanted: readonly string[],
): FileElement[] {
  if (wanted.length === 0) return [...elements];
  return elements
    .map((element) => ({
      element,
      rank: Math.min(...wanted.map((text) => rankOf(element, text))),
    }))
    .filter(({ rank }) => rank < Infinity)
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ element }) => element);
}

function rankOf(element: FileElement, text: string): number {
  const id = element.id.toLowerCase();
  const path = withoutParameters(pathOf(id));
  const name = path.slice(path.lastIndexOf('.') + 1);
  if ([id, pathOf(id), path].includes(text) || path.endsWith(`.${text}`))
    return 0;
  if (name.includes(text)) return 1;
  if (id.includes(text)) return 2;
  return textOf(element).includes(text) ? 3 : Infinity;
}

function waysToNarrow(
  found: readonly FileElement[],
  within: string,
  isRanked: boolean,
): string {
  return [
    `${found.length} found${isRanked ? ', the closest first' : ''}: too many to print whole. Narrow with --kind or --within.`,
    `--kind: ${countsOf(found.map(kindOf))}`,
    ...placesOf(found, within),
  ].join('\n');
}

function placesOf(found: readonly FileElement[], within: string): string[] {
  const paths = found.map(({ id }) => withoutParameters(pathOf(id)).split('.'));
  const outer = pathOf(within);
  let depth = outer === '' ? 1 : outer.split('.').length + 1;
  const holders = () =>
    paths
      .filter((path) => path.length > depth)
      .map((path) => path.slice(0, depth).join('.'));
  let places = holders();
  while (new Set(places).size === 1) {
    depth += 1;
    const deeper = holders();
    if (deeper.length === 0) break;
    places = deeper;
  }
  return places.length === 0
    ? []
    : [`--within: ${countsOf(places, PLACES_LISTED)}`];
}

function countsOf(names: readonly string[], limit = Infinity): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  const listed = [...counts].toSorted(([, a], [, b]) => b - a);
  const left = listed.length - limit;
  return [
    ...listed.slice(0, limit).map(([name, count]) => `${name} (${count})`),
    ...(left > 0 ? [`and ${left} others`] : []),
  ].join(', ');
}

const pathOf = (id: string): string => id.slice(id.indexOf('|') + 1);

const withoutParameters = (path: string): string => path.replace(/\(.*$/, '');

function idsOf(rest: readonly FileElement[]): string[] {
  if (rest.length === 0) return [];
  const ids = fitting(
    rest.map(({ id }) => id),
    IDS_LENGTH,
  );
  const left = rest.length - ids.length;
  return [
    [
      `${rest.length} more, by id only:`,
      ...ids,
      ...(left === 0 ? [] : [`and ${left} not listed.`]),
    ].join('\n'),
  ];
}

function fitting(texts: readonly string[], length: number): string[] {
  let used = 0;
  const end = texts.findIndex((text, at) => {
    used += text.length + 2;
    return at > 0 && used > length;
  });
  return texts.slice(0, end < 0 ? texts.length : end);
}

function textOf({ id, fields }: FileElement): string {
  return `${id} ${JSON.stringify(fields)}`.toLowerCase();
}

function relationsByEnd(
  relations: readonly FileRelation[],
): Map<string, FileRelation[]> {
  const byEnd = new Map<string, FileRelation[]>();
  for (const relation of relations) {
    if (CONTAINS.has(relation.kind)) continue;
    for (const end of new Set([relation.from, relation.to])) {
      const known = byEnd.get(end);
      if (known === undefined) byEnd.set(end, [relation]);
      else known.push(relation);
    }
  }
  return byEnd;
}

function describe(
  element: FileElement,
  relations: FileRelation[],
  withDiagram: boolean,
): string {
  const { id, mark, fields } = element;
  const kind = fields.type ?? fields.kind;
  const title = [
    id,
    ...(typeof kind === 'string' ? [`[${kind}]`] : []),
    ...(mark === null ? [] : [`(${mark})`]),
  ].join(' ');
  return [
    title,
    ...PLAIN_FIELDS.filter((name) => fields[name] !== undefined).map(
      (name) => `  ${name}: ${String(fields[name]) || '(empty)'}`,
    ),
    ...stepsOf(fields.steps),
    ...['options', 'choice']
      .filter((name) => fields[name] !== undefined)
      .map((name) => `  ${name}: ${JSON.stringify(fields[name])}`),
    ...diagramOf(fields.diagram, withDiagram),
    ...relations.toSorted(inReadingOrder).map((each) => `  ${line(each, id)}`),
  ].join('\n');
}

function diagramOf(diagram: unknown, whole: boolean): string[] {
  if (typeof diagram !== 'string') return [];
  return whole
    ? ['  diagram:', ...diagram.split('\n').map((each) => `    ${each}`)]
    : ['  diagram: find this element alone to see it'];
}

function stepsOf(steps: unknown): string[] {
  if (!Array.isArray(steps)) return [];
  return (steps as { kind: string; text: string }[]).map(
    ({ kind, text }) => `  ${kind} ${text}`,
  );
}

function inReadingOrder(a: FileRelation, b: FileRelation): number {
  return (
    a.kind.localeCompare(b.kind) ||
    (a.position ?? a.order ?? 0) - (b.position ?? b.order ?? 0)
  );
}

function line(relation: FileRelation, id: string): string {
  const { kind, from, to, name, cardinality, position, order, mark } = relation;
  const number = position ?? order;
  const slot = [
    ...(number === undefined ? [] : [String(number)]),
    ...(name === undefined ? [] : [`${name}:`]),
  ];
  const marked = mark === null ? '' : ` (${mark})`;
  const many =
    cardinality === undefined || cardinality === '1' ? '' : ` ${cardinality}`;
  return from === id
    ? `${[kind, ...slot].join(' ')} ${to === undefined ? '(as it is)' : shortened(to, id)}${many}${marked}`
    : `${shortened(from, id)} ${[kind, ...slot].join(' ')} this${many}${marked}`;
}

function shortened(other: string, id: string): string {
  const inside = `${pathOf(id)}.`;
  const start = other.indexOf('|') + 1;
  return other.startsWith(inside, start)
    ? `${other.slice(0, start)}….${other.slice(start + inside.length)}`
    : other;
}

const USAGE =
  'Usage: elements.ts <working-file.json> [--find "text, other text"] [--kind "rule, aggregate"] [--within "Sales.Orders"]';

function parse(args: string[]): { path: string; search: Search } {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      find: { type: 'string', default: '' },
      kind: { type: 'string', default: '' },
      within: { type: 'string', default: '' },
    },
  });
  const [path, ...rest] = positionals;
  if (path === undefined || rest.length > 0) throw new Error(USAGE);
  return {
    path,
    search: {
      find: listIn(values.find),
      kinds: listIn(values.kind),
      within: values.within.trim(),
    },
  };
}

const listIn = (texts: string): string[] =>
  texts
    .split(',')
    .map((text) => text.trim())
    .filter((text) => text !== '');

if (import.meta.main) {
  try {
    const { path, search } = parse(process.argv.slice(2));
    console.log(describeElements(await readModelFile(path), search));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
