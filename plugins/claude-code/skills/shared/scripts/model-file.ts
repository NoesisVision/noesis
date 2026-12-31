import { readFile } from 'node:fs/promises';

type Mark = 'added' | 'modified' | 'removed';

export interface FileElement {
  id: string;
  mark: Mark | null;
  fields: Record<string, unknown>;
}

export interface FileRelation {
  kind: string;
  from: string;
  to: string;
  name?: string;
  cardinality?: string;
  position?: number;
  order?: number;
  mark: Mark | null;
}

export interface ModelFile {
  description: string;
  elements: FileElement[];
  relations: FileRelation[];
}

const MARKS: readonly Mark[] = ['added', 'modified', 'removed'];

const LISTS: ReadonlySet<string> = new Set([
  'problems',
  'decisions',
  'modules',
  'buildingBlocks',
  'behaviors',
  'rules',
  'scenarios',
  'actors',
  'manualProcesses',
  'relations',
]);

type Json = Record<string, unknown>;

export async function readModelFile(path: string): Promise<ModelFile> {
  const content: unknown = JSON.parse(await readFile(path, 'utf8'));
  const model = [content, ...(isJson(content) ? Object.values(content) : [])]
    .filter(isJson)
    .find((each) => Object.keys(each).some((key) => LISTS.has(key)));
  if (model === undefined) {
    throw new Error(
      `${path} holds no system model, design document or buffer.`,
    );
  }
  return modelFileOf(model);
}

export function modelFileOf(content: unknown): ModelFile {
  if (!isJson(content)) throw new Error('The file holds no JSON object.');
  const elements: FileElement[] = [];
  const relations: FileRelation[] = [];
  for (const [list, value] of Object.entries(content)) {
    for (const [mark, item] of markedItems(value)) {
      if (list === 'relations') relations.push(relationOf(item, mark));
      else elements.push(elementOf(item, mark));
    }
  }
  const description = valueOf(content.description);
  return {
    description: typeof description === 'string' ? description : '',
    elements,
    relations,
  };
}

export const relationKeyOf = ({
  kind,
  from,
  to,
  name,
}: FileRelation): string =>
  kind.startsWith('has_')
    ? `${kind} ${from} ${name ?? ''}`
    : `${kind} ${from} ${to}`;

function* markedItems(list: unknown): Generator<[Mark | null, unknown]> {
  if (Array.isArray(list)) {
    for (const item of list) if (isJson(item)) yield [null, item];
    return;
  }
  if (!isJson(list)) return;
  for (const mark of MARKS) {
    const items = list[mark];
    if (!Array.isArray(items)) continue;
    for (const item of items) yield [mark, item];
  }
}

function elementOf(item: unknown, mark: Mark | null): FileElement {
  if (!isJson(item)) return { id: String(item), mark, fields: {} };
  const { id, ...rest } = item;
  const fields = Object.fromEntries(
    Object.entries(rest)
      .map(([name, value]) => [name, valueOf(value)] as const)
      .filter(([, value]) => value !== undefined && value !== null),
  );
  return { id: String(id), mark, fields };
}

function relationOf(item: unknown, mark: Mark | null): FileRelation {
  if (!isJson(item)) throw new Error(`Not a relation: ${JSON.stringify(item)}`);
  const values = Object.fromEntries(
    Object.entries(item).map(([name, value]) => [name, valueOf(value)]),
  );
  return { ...values, mark } as unknown as FileRelation;
}

function valueOf(field: unknown): unknown {
  if (!isJson(field)) return field;
  if (field.changed === false) return undefined;
  return 'value' in field ? field.value : field;
}

function isJson(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
