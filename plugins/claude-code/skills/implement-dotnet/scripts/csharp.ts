const PRIMITIVES: Record<string, string> = {
  string: 'string',
  integer: 'int',
  decimal: 'decimal',
  boolean: 'bool',
  date: 'LocalDate',
  datetime: 'Instant',
  duration: 'Duration',
  uuid: 'Guid',
};

export const primitiveOf = (id: string): string | undefined =>
  id.startsWith('primitive|')
    ? PRIMITIVES[id.slice('primitive|'.length)]
    : undefined;

export function identifierOf(sentence: string): string {
  return sentence
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join('')
    .replace(/^(\d)/, '_$1');
}

export function sentenceOf(identifier: string): string {
  const words = identifier
    .replace(/([\p{L}])(\d)/gu, '$1 $2')
    .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[ _]+/)
    .filter(Boolean);
  const isCapitalRun = (word: string) =>
    word.length > 1 && !/\p{Ll}/u.test(word);
  return words
    .map((word, index) =>
      index === 0 || isCapitalRun(word) ? word : word.toLowerCase(),
    )
    .join(' ');
}

export const nameArgument = (name: string): string =>
  sentenceOf(identifierOf(name)) === name ? '' : literal(name);

export const literal = (text: string): string =>
  `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n')}"`;

const KEYWORDS = new Set(
  (
    'abstract as base bool break byte case catch char checked class const continue decimal default delegate do ' +
    'double else enum event explicit extern false finally fixed float for foreach goto if implicit in int ' +
    'interface internal is lock long namespace new null object operator out override params private protected ' +
    'public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw ' +
    'true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while'
  ).split(' '),
);

const TYPE_KEYWORDS =
  /^(bool|byte|char|decimal|double|float|int|long|object|sbyte|short|string|uint|ulong|ushort|void)$/;
const TYPE_STARTS = new Set(['async', 'required', 'partial', 'where', 'await']);

export const startsType = (word: string): boolean =>
  TYPE_STARTS.has(word) || (KEYWORDS.has(word) && !TYPE_KEYWORDS.test(word));

export const camel = (name: string): string =>
  escaped(name[0]!.toLowerCase() + name.slice(1));

export const escaped = (name: string): string =>
  KEYWORDS.has(name) ? `@${name}` : name;

export const kebab = (name: string): string =>
  sentenceOf(name).toLowerCase().replaceAll(' ', '-');

export function indent(text: string, depth = 1): string {
  return text.replace(/^(?=.)/gm, '    '.repeat(depth));
}

export function wrapped(
  head: string,
  items: readonly string[],
  tail: string,
  width = 126,
): string {
  const line = `${head}(${items.join(', ')})${tail}`;
  const longest = Math.max(...line.split('\n').map((each) => each.length));
  return longest <= width && items.length <= 4
    ? line
    : `${head}(\n${indent(items.join(',\n'))})${tail}`;
}

export function definitionAttribute(text: string | null | undefined): string[] {
  if (!text) return [];
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > 88) {
    const at = rest.lastIndexOf(' ', 88) + 1 || rest.length;
    chunks.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  chunks.push(rest);
  return [`[Definition(${chunks.map(literal).join(` +\n${' '.repeat(12)}`)})]`];
}

const LINE = 130;

const CLOSING_MEMBER =
  /\n {4,}public (?:static [\w<>?.]+ operator|override string ToString\()/;

const NESTED_TYPE =
  /\n(?: {4,}\[[^\n]*\]\n)* {4,}(?:public|private|internal|protected)[\w ]* (?:class|record|struct|interface|union|enum) /;

export class SourceFile {
  constructor(public text: string) {}

  get namespace(): string {
    return /^namespace ([\w.]+);/m.exec(this.text)?.[1] ?? '';
  }

  use(namespaces: Iterable<string>): this {
    const missing = [...new Set(namespaces)].filter(
      (each) =>
        !isInside(this.namespace, each) &&
        !this.text.includes(`using ${each};`),
    );
    if (missing.length === 0) return this;
    const lines = this.text.split('\n');
    const plain = /^using [\w.]+;$/;
    const last = lines.findLastIndex((line) => plain.test(line));
    const kept = lines.slice(0, last + 1).filter((line) => plain.test(line));
    const others = lines.slice(0, last + 1).filter((line) => !plain.test(line));
    const sorted = [...kept, ...missing.map((each) => `using ${each};`)].sort(
      byUsing,
    );
    this.text = [
      ...others,
      ...sorted,
      ...(last < 0 ? [''] : []),
      ...lines.slice(last + 1),
    ].join('\n');
    return this;
  }

  has(type: string): boolean {
    return this.startOf(type) >= 0;
  }

  append(type: string, member: string): this {
    const { open, close } = this.bodyOf(type);
    const body = this.text.slice(open + 1, close);
    const nested = CLOSING_MEMBER.exec(body) ?? NESTED_TYPE.exec(body);
    if (nested && !NESTED_TYPE.test(`\n${indent(member)}`)) {
      const at = this.startOfMember(open + 1 + nested.index + 1);
      const depth = /^ */.exec(nested[0].slice(1))![0].length / 4;
      this.text = `${this.text.slice(0, at)}${indent(member, depth)}\n\n${this.text.slice(at)}`;
      return this;
    }
    const isEmpty = this.text.slice(open + 1, close).trim() === '';
    const depth = /( *)$/.exec(this.text.slice(0, close))![1]!.length / 4;
    const before = this.text.slice(0, close).trimEnd();
    this.text = `${before}\n${isEmpty ? '' : '\n'}${indent(member, depth + 1)}\n${'    '.repeat(depth)}${this.text.slice(close)}`;
    return this;
  }

  insertProperties(type: string, properties: readonly string[]): this {
    const { open, close } = this.bodyOf(type);
    const body = this.text.slice(open + 1, close);
    const firstMethod =
      /^ {4,}(?:public|private|internal|protected)[^\n;={]*\(/m.exec(body);
    const at = firstMethod
      ? this.startOfMember(open + 1 + firstMethod.index)
      : open + 1 + body.trimEnd().length + 1;
    const block = properties.map((each) => `${indent(each)}\n`).join('');
    this.text = `${this.text.slice(0, at)}${block}${firstMethod ? '\n' : ''}${this.text.slice(at)}`;
    return this;
  }

  addParameters(type: string, parameters: readonly string[]): this {
    const open = this.text.indexOf('(', this.startOf(type));
    const close = matching(this.text, open);
    const list = this.text.slice(open + 1, close);
    const start = this.text.lastIndexOf('\n', open) + 1;
    const margin = /^ */.exec(this.text.slice(start))![0];
    const line = `${this.text.slice(start, close)}, ${parameters.join(', ')}${/^[^\n]*/.exec(this.text.slice(close))![0]}`;
    const isLong = !list.includes('\n') && line.length > LINE;
    const separator = isLong || list.includes('\n') ? `,\n${margin}    ` : ', ';
    const kept = isLong
      ? `\n${margin}    ${list.replaceAll(/, (?![^<]*>)/g, separator)}`
      : list;
    this.text = `${this.text.slice(0, open + 1)}${kept}${parameters.map((each) => `${separator}${each}`).join('')}${this.text.slice(close)}`;
    return this;
  }

  define(declaration: RegExp, definition: string): this {
    const at = declaration.exec(this.text)?.index;
    if (at === undefined) return this;
    const start = this.text.lastIndexOf('\n', at) + 1;
    const margin = /^ */.exec(this.text.slice(start))![0];
    const before = this.text
      .slice(0, start)
      .replace(
        /[ ]*\[Definition\("(?:[^"\\]|\\.|"\s*\+\s*")*"\)\]\n((?:[ ]*\[[^\n]*\]\n)*)$/,
        '$1',
      );
    const attribute = definitionAttribute(definition)[0]!.replaceAll(
      '\n',
      `\n${margin}`,
    );
    this.text = `${before}${margin}${attribute}\n${this.text.slice(start)}`;
    return this;
  }

  private startOfMember(line: number): number {
    let start = line;
    while (start > 0) {
      const before = this.text.lastIndexOf('\n', start - 2) + 1;
      if (!/^\s*[["].*(?:\]|\+)$/.test(this.text.slice(before, start - 1)))
        return start;
      start = before;
    }
    return start;
  }

  private startOf(type: string): number {
    const declared = new RegExp(
      `\\b(?:class|record|struct|interface|union|enum) ${type}\\b`,
    );
    return declared.exec(this.text)?.index ?? -1;
  }

  private bodyOf(type: string): { open: number; close: number } {
    const start = this.startOf(type);
    if (start < 0)
      throw new Error(
        `No type ${type} in the file of namespace ${this.namespace}.`,
      );
    const end = /[;{]/.exec(withoutText(this.text).slice(start))!.index + start;
    if (this.text[end] === ';') {
      this.text = `${this.text.slice(0, end)}\n{\n}${this.text.slice(end + 1)}`;
      return { open: end + 1, close: end + 3 };
    }
    return { open: end, close: matching(this.text, end) };
  }
}

export const isInside = (namespace: string, outer: string): boolean =>
  outer === '' || namespace === outer || namespace.startsWith(`${outer}.`);

const byUsing = (a: string, b: string): number =>
  usingKey(a).localeCompare(usingKey(b), 'en');

const usingKey = (line: string): string => {
  const name = line.slice('using '.length, -1);
  return `${name.startsWith('System') ? 0 : 1}${name.replaceAll('.', ' ')}`;
};

function matching(text: string, open: number): number {
  const code = withoutText(text);
  const pair = code[open] === '(' ? '()' : '{}';
  let depth = 0;
  for (let at = open; at < code.length; at++) {
    if (code[at] === pair[0]) depth++;
    if (code[at] === pair[1] && --depth === 0) return at;
  }
  throw new Error('Unbalanced brackets.');
}

const withoutText = (text: string): string =>
  text.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'|\/\/[^\n]*/g, (found) =>
    ' '.repeat(found.length),
  );
