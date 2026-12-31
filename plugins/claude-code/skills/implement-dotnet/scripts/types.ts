import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  camel,
  escaped,
  identifierOf,
  isInside,
  primitiveOf,
  startsType,
} from './csharp.ts';
import { type Design, kindOf, pathOf, type Relation } from './design.ts';
import type { Layout } from './layout.ts';
import type { Plan } from './plan.ts';

const TOOLKIT: Record<string, string> = {
  AbstractValidator: 'FluentValidation',
  CultureInfo: 'System.Globalization',
  Clock: 'NoesisVision.TechToolkit.Time',
  Duration: 'NodaTime',
  ExcludeFromScan: 'NoesisVision.Annotations',
  IEndpointRouteBuilder: 'Microsoft.AspNetCore.Routing',
  Instant: 'NodaTime',
  LocalDate: 'NodaTime',
  MapDelete: 'NoesisVision.TechToolkit.Api.Endpoints',
  MapGet: 'NoesisVision.TechToolkit.Api.Endpoints',
  MapGroup: 'Microsoft.AspNetCore.Builder',
  MapPost: 'NoesisVision.TechToolkit.Api.Endpoints',
  MapPut: 'NoesisVision.TechToolkit.Api.Endpoints',
  RootEntity: 'NoesisVision.TechToolkit.Domain',
  StateChange: 'NoesisVision.TechToolkit.Domain',
  TransactionalUseCase: 'NoesisVision.TechToolkit.Persistence.Transactions',
  StatusCodes: 'Microsoft.AspNetCore.Http',
  WithTags: 'Microsoft.AspNetCore.Http',
  InputValidationException: 'NoesisVision.TechToolkit.Validation',
  ValueObject: 'NoesisVision.TechToolkit.Domain',
  ValueObjects: 'NoesisVision.TechToolkit.Domain',
};

const ASYNC = new Set(['repository', 'gateway', 'provider', 'publisher']);
const INJECTED = new Set([...ASYNC, 'factory', 'domain_service']);
export interface Parameter {
  name: string;
  type: string;
}

export interface Signature {
  name: string;
  parameters: Parameter[];
  output: string | undefined;
  isStatic: boolean;
  isAsync: boolean;
}

export class Types {
  private sources: string | undefined;
  private readonly namespaces = new Map<string, Set<string>>();

  constructor(
    readonly design: Design,
    readonly layout: Layout,
    private readonly plan: Plan,
  ) {
    for (const { id, change } of design.elements.values()) {
      if (kindOf(id) !== 'building_block' || change === 'removed') continue;
      const name = this.nameOf(id).split('.')[0]!;
      const namespace = layout.placeOf(moduleOf(id)).namespace;
      this.namespaces.set(
        name,
        (this.namespaces.get(name) ?? new Set()).add(namespace),
      );
    }
  }

  nameOf(id: string): string {
    return pathOf(id).split('.').at(-1)!.replaceAll(' ', '.');
  }

  simpleNameOf(id: string): string {
    return this.nameOf(id).split('.').at(-1)!;
  }

  refer(id: string, from: string, fromSpecs = false): string {
    const name = this.nameOf(id);
    const module = moduleOf(id);
    if (module === from || this.namespaces.get(name.split('.')[0]!)?.size === 1)
      return name;
    if (fromSpecs) return `${this.layout.placeOf(module).namespace}.${name}`;
    const [root, ...inner] = module.split('.');
    return [
      ...(root === from.split('.')[0] && inner.length > 0 ? inner : [module]),
      name,
    ].join('.');
  }

  typeOf(slot: Relation, from: string, fromSpecs = false): string {
    const single = primitiveOf(slot.to) ?? this.refer(slot.to, from, fromSpecs);
    if (slot.cardinality === '0..1') return `${single}?`;
    if (slot.cardinality !== '*') return single;
    return single.endsWith('StateChanged')
      ? `IReadOnlyList<${single}>`
      : `ImmutableArray<${single}>`;
  }

  state(block: string, from = moduleOf(block)): Parameter[] {
    return this.slots(block, 'has_state', from);
  }

  signatureOf(behavior: string, fromSpecs = false): Signature {
    const block = this.design.blockOf(behavior)!;
    const from = moduleOf(block);
    const { name } = this.design.elements.get(behavior)!;
    const [output] = this.design.from(behavior, 'has_output');
    const parameters = this.slots(behavior, 'has_input', from, fromSpecs);
    const method = identifierOf(name.replace(/\(.*$/, ''));
    const isTry =
      /^Try(Parse|Get)/.test(method) &&
      output?.to === 'primitive|boolean' &&
      parameters.length > 1;
    if (isTry) parameters.at(-1)!.type = `out ${parameters.at(-1)!.type}`;
    return {
      name: method,
      parameters,
      output: output && this.typeOf(output, from, fromSpecs),
      isStatic: this.isStatic(behavior, method),
      isAsync: this.isAsync(behavior),
    };
  }

  declarationOf(behavior: string): RegExp {
    const { name, parameters } = this.signatureOf(behavior);
    const types = parameters.map(
      ({ type }) => `${literally(type)}\\s+\\w+[^,)]*`,
    );
    return new RegExp(` ${name}\\(\\s*${types.join(',\\s*')}`);
  }

  isAsync(behavior: string, seen: ReadonlySet<string> = new Set()): boolean {
    const block = this.design.blockOf(behavior);
    if (!block || seen.has(behavior)) return false;
    const [contract] = this.design.from(block, 'extends');
    const { name } = this.design.elements.get(behavior)!;
    const promised = this.design
      .from(contract?.to ?? '', 'exposes')
      .find(({ to }) => this.design.elements.get(to)!.name === name);
    if (promised)
      return this.isAsync(promised.to, new Set([...seen, behavior]));
    const written = this.isWrittenAsync(behavior, block);
    if (written !== undefined) return written;
    const role =
      this.design.typeOf(contract?.to ?? '') ?? this.design.typeOf(block)!;
    if (ASYNC.has(role)) return true;
    return this.design
      .from(behavior, 'behavior_invokes_behavior')
      .some(({ to }) => this.isAsync(to, new Set([...seen, behavior])));
  }

  inputOf(useCase: string): string {
    const { name, parameters } = this.signatureOf(useCase);
    return parameters[0]?.type ?? name;
  }

  dependenciesOfBlock(block: string): Parameter[] {
    return this.design
      .from(block, 'exposes')
      .flatMap(({ to }) => this.dependenciesOf(to))
      .filter(
        ({ type }, index, all) =>
          all.findIndex((other) => other.type === type) === index,
      );
  }

  dependenciesOf(behavior: string): Parameter[] {
    const passed = new Set(
      this.design.from(behavior, 'has_input').map(({ to }) => to),
    );
    const block = this.design.blockOf(behavior)!;
    const invoked = this.design
      .from(behavior, 'behavior_invokes_behavior')
      .map(({ to }) => to);
    const blocks = [
      ...new Set(invoked.map((each) => this.design.blockOf(each))),
    ].filter(
      (each): each is string =>
        each !== undefined && each !== block && !passed.has(each),
    );
    const needsClock = invoked.some((each) =>
      this.design.from(each, 'has_input').some(isCurrentTime),
    );
    const useCases = invoked.filter(
      (each) =>
        this.design.isUseCase(each) && this.design.blockOf(each) !== block,
    );
    return [
      ...useCases.map((each) => {
        const { name, output = 'Unit' } = this.signatureOf(each);
        return {
          name: camel(name),
          type: `UseCase<${this.inputOf(each)}, ${output}>`,
        };
      }),
      ...blocks
        .filter((each) => this.isInjected(each))
        .map((each) => this.dependency(each, moduleOf(block))),
      ...(needsClock &&
      !this.design.from(behavior, 'has_input').some(isCurrentTime)
        ? [{ name: 'clock', type: 'Clock' }]
        : []),
    ];
  }

  usingsOf(text: string): string[] {
    const found = new Set<string>();
    const code = text
      .replace(/"(?:\\.|[^"\\])*"/g, '')
      .replaceAll('[ValueObject]', '');
    for (const { 1: name, index } of code.matchAll(/(?<![\w.])([A-Z]\w*)/g)) {
      const known = this.namespaces.get(name!);
      if (known?.size === 1 && !isDeclaredName(code.slice(0, index)))
        found.add([...known][0]!);
      if (TOOLKIT[name!]) found.add(TOOLKIT[name!]!);
    }
    for (const [, name] of text.matchAll(/\.(MapGroup|WithTags)\b/g))
      found.add(TOOLKIT[name!]!);
    return [...found];
  }

  namespacesIn(root: string): string[] {
    const outer = this.layout.placeOf(root).namespace;
    return [
      ...new Set([...this.namespaces.values()].flatMap((each) => [...each])),
    ].filter((each) => isInside(each, outer));
  }

  private isWrittenAsync(behavior: string, block: string): boolean | undefined {
    const { source, change } = this.design.elements.get(behavior)!;
    if (
      change !== 'added' &&
      source &&
      existsSync(source.path) &&
      source.startLine
    ) {
      const lines = readFileSync(source.path, 'utf8').split('\n');
      return lines
        .slice(source.startLine - 1, source.startLine + 5)
        .join(' ')
        .split('(')[0]!
        .includes('Task');
    }
    const siblings = this.design
      .from(block, 'exposes')
      .filter(
        ({ to }) =>
          to !== behavior && this.design.elements.get(to)!.change !== 'added',
      );
    const role = this.design.typeOf(block)!;
    if (!ASYNC.has(role) || siblings.length === 0) return undefined;
    return siblings.some(({ to }) => this.isWrittenAsync(to, block));
  }

  private isInjected(block: string): boolean {
    const { type } = this.design.elements.get(block)!;
    return INJECTED.has(type!);
  }

  private dependency(block: string, from: string): Parameter {
    const type = this.refer(block, from);
    const parts = this.nameOf(block).split('.');
    const kept = parts.join('').replace(/Repository$/, '');
    const name = parts.at(-1)!.endsWith('Repository') ? plural(kept) : kept;
    return { name: this.usualNameOf(type, from) ?? camel(name), type };
  }

  private usualNameOf(type: string, from: string): string | undefined {
    const { dir } = this.layout.placeOf(from.split('.')[0]!);
    this.sources ??= existsSync(dir)
      ? readdirSync(dir, { recursive: true, encoding: 'utf8' })
          .filter((path) => path.endsWith('.cs') && !/\b(bin|obj)\//.test(path))
          .map((path) => readFileSync(join(dir, path), 'utf8'))
          .join('\n')
      : '';
    const names = [
      ...this.sources.matchAll(
        new RegExp(`[(,\\s]${type.replaceAll('.', '\\.')} (\\w+)[,)]`, 'g'),
      ),
    ].map(([, name]) => name!);
    return names.sort(
      (a, b) =>
        names.filter((each) => each === b).length -
        names.filter((each) => each === a).length,
    )[0];
  }

  private slots(
    id: string,
    kind: string,
    from: string,
    fromSpecs = false,
  ): Parameter[] {
    return this.design.from(id, kind).map((slot) => ({
      name: escaped(slot.name ?? 'value'),
      type: this.typeOf(slot, from, fromSpecs),
    }));
  }

  private isStatic(behavior: string, method: string): boolean {
    return (
      method.startsWith('TryParse') ||
      this.plan.statics[pathOf(behavior)] === 'static'
    );
  }
}

export const moduleOf = (block: string): string =>
  pathOf(block).split('.').slice(0, -1).join('.');

export const returnTypeOf = ({ output, isAsync }: Signature): string => {
  if (!isAsync) return output ?? 'void';
  return output ? `Task<${output}>` : 'Task';
};

export const parametersOf = (parameters: readonly Parameter[]): string[] =>
  parameters.map(({ name, type }) => `${type} ${name}`);

const isCurrentTime = ({ to, name }: Relation): boolean =>
  ['primitive|datetime', 'primitive|date'].includes(to) &&
  /^(now|today)$/i.test(name ?? '');

const plural = (name: string): string =>
  /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;

export const literally = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isDeclaredName = (before: string): boolean => {
  const [, word] = /([\w>?]+)[ \t]+$/.exec(before) ?? [];
  return word !== undefined && !startsType(word);
};
