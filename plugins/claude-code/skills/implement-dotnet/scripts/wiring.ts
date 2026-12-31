import { join } from 'node:path';
import { endpointsMethod } from './blocks.ts';
import { camel, identifierOf } from './csharp.ts';
import { type Design, type Element, pathOf } from './design.ts';
import type { Files } from './files.ts';
import { isNotFound, newScenariosOf, type Plan } from './plan.ts';
import { moduleOf, type Types } from './types.ts';

export class Wiring {
  constructor(
    private readonly design: Design,
    private readonly types: Types,
    private readonly plan: Plan,
    private readonly files: Files,
  ) {}

  register(): void {
    for (const block of this.design.changed('building_block', 'added')) {
      const root = moduleOf(block.id).split('.')[0]!;
      const type = this.types.refer(block.id, root);
      if (block.type === 'out_adapter')
        for (const { to } of this.design.from(block.id, 'extends'))
          this.registerIn(
            root,
            /\.AddScoped<[^,>]+, [^>]+>\(\)/,
            `.AddScoped<${this.types.refer(to, root)}, ${type}>()`,
          );
      if (
        block.type === 'in_adapter' &&
        this.types.dependenciesOfBlock(block.id).length > 0
      )
        this.registerIn(
          root,
          /\.AddScoped<[^,>]+>\(\)/,
          `.AddScoped<${type}>()`,
        );
      if (
        ['domain_service', 'factory'].includes(block.type!) &&
        this.design.from(block.id, 'extends').length === 0
      )
        this.registerIn(
          root,
          /\.AddScoped<[^,>]+>\(\)/,
          `.AddScoped<${type}>()`,
        );
      if (
        block.type === 'application_service' &&
        !this.design.handlesEvents(block.id)
      )
        this.registerIn(
          root,
          /\.AddBehaviorsOf\(/,
          `.AddBehaviorsOf(typeof(${type}))`,
        );
    }
  }

  expose(): void {
    for (const [path, route] of Object.entries(this.plan.routes)) {
      if (route === 'none') continue;
      const [verb = '', pattern = ''] = route.split(/\s+/);
      if (!/^(GET|POST|PUT|DELETE)$/.test(verb) || !pattern.startsWith('/'))
        throw new Error(
          `The route of ${path} is not like "POST /path": ${route}`,
        );
      if (verb !== 'GET' && pattern.includes('{'))
        throw new Error(
          `The route of ${path} has a parameter, but a ${verb} request carries its input in the body.`,
        );
      this.map(this.design.elements.get(`behavior|${path}`)!, verb, pattern);
    }
  }

  private map(behavior: Element, verb: string, pattern: string): void {
    const module = moduleOf(this.design.blockOf(behavior.id)!);
    const { file, type, method } = this.endpointsOf(module);
    const endpoint = this.endpoint(behavior, verb, pattern);
    if (verb === 'POST' && pattern === '/')
      this.files.byHand.push(
        `POST / of ${type} creates something: answer it the way the other endpoints that create do.`,
      );
    this.files.edit(file, (source) => {
      const start = source.text.indexOf(` ${method}(`);
      const end = source.text.indexOf('\n        return ', start);
      const group = /var (\w+) = \w+\.MapGroup\(/.exec(
        source.text.slice(start, end),
      )?.[1];
      if (end < 0 || !group) {
        this.files.byHand.push(
          `Map ${verb} ${pattern} in ${type}: its route group was not found.`,
        );
        return;
      }
      source.text = `${source.text.slice(0, end)}\n        ${group}${endpoint}${source.text.slice(end)}`;
      source.use([
        ...this.types.usingsOf(endpoint),
        'NoesisVision.TechToolkit.Api.Endpoints',
      ]);
    });
  }

  private endpoint(behavior: Element, verb: string, pattern: string): string {
    const module = moduleOf(this.design.blockOf(behavior.id)!);
    const {
      name,
      parameters,
      output = 'Unit',
    } = this.types.signatureOf(behavior.id);
    const input = this.types.inputOf(behavior.id);
    const isLost = this.design
      .from(behavior.id, 'behavior_governs_rule')
      .some(({ to }) =>
        newScenariosOf(this.design, this.design.elements.get(to)!).some(
          ({ steps }) => steps?.some(isNotFound),
        ),
      );
    const notFound = isLost
      ? '\n            .ProducesProblem(StatusCodes.Status404NotFound)'
      : '';
    const map = `.Map${verb[0]}${verb.slice(1).toLowerCase()}`;
    if (verb === 'POST' && parameters.length > 0)
      return `${map}<${input}, ${output}>(version: 1, "${pattern}")${notFound};`;
    const [slot] = this.design.from(behavior.id, 'has_input');
    const values =
      slot && verb === 'GET' ? this.types.state(slot.to, module) : [];
    const useCase = camel(name);
    const taken =
      slot && verb !== 'GET'
        ? [`${input} input`]
        : values.map((value) => `${value.type} ${camel(value.name)}`);
    const passed =
      slot && verb !== 'GET'
        ? 'input'
        : `new ${input}(${values.map((value) => camel(value.name)).join(', ')})`;
    const list = [...taken, `UseCase<${input}, ${output}> ${useCase}`];
    const head =
      list.length > 3
        ? `(\n                ${list.join(',\n                ')})`
        : `(${list.join(', ')})`;
    return `${map}(\n            version: 1,\n            "${pattern}",\n            ${head} =>\n                ${useCase}(${passed}))${notFound};`;
  }

  private endpointsOf(module: string): {
    file: string;
    type: string;
    method: string;
  } {
    const known = [...this.design.elements.values()].find(
      ({ id, type, change }) =>
        type === 'in_adapter' &&
        change !== 'removed' &&
        moduleOf(id) === module &&
        this.mapMethodOf(id) !== undefined,
    );
    if (known)
      return {
        file: this.types.layout.fileOf(known.id),
        type: this.types.nameOf(known.id),
        method: this.mapMethodOf(known.id)!,
      };
    const area = module.split('.').at(-1)!;
    const type = `${area}Endpoints`;
    const method = `Map${area}`;
    const { dir, namespace } = this.types.layout.placeOf(module);
    const file = join(dir, `${type}.cs`);
    if (!this.files.exists(file)) {
      const body = endpointsMethod(method, module).replace(/^(?=.)/gm, '    ');
      const usings =
        'using Microsoft.AspNetCore.Builder;\nusing Microsoft.AspNetCore.Routing;\n\n';
      this.files.write(
        file,
        `${usings}namespace ${namespace};\n\n[Layer("Adapters")]\n[InAdapter]\npublic static class ${type}\n{\n${body}\n}\n`,
      );
    }
    return { file, type, method };
  }

  start(root: string): void {
    const added = this.files
      .find(
        '.',
        (path) =>
          path.endsWith('Endpoints.cs') && this.files.created.includes(path),
      )
      .flatMap((path) =>
        [
          ...this.files
            .read(path)
            .matchAll(/public static IEndpointRouteBuilder (Map\w+)\(/g),
        ].map(([, name]) => ({ path, name: name! })),
      );
    const program = this.files
      .find('.', (path) => path.endsWith('Program.cs'))
      .find((path) => /\n\s+\.Map\w+\(\)/.test(this.files.read(path)));
    for (const { path, name } of added) {
      if (program && this.files.read(program).includes(`.${name}()`)) continue;
      if (!program) {
        this.files.byHand.push(
          `Call ${name}() where the application maps its endpoints.`,
        );
        continue;
      }
      this.files.edit(program, (source) => {
        source.text = afterLast(
          source.text,
          /\n\s+\.Map\w+\(\)/,
          `.${name}()`,
        )!;
        source.use([
          /^namespace ([\w.]+);/m.exec(this.files.read(path))![1]!,
          this.types.layout.placeOf(root).namespace,
        ]);
      });
    }
  }

  private mapMethodOf(block: string): string | undefined {
    const behavior = this.design
      .from(block, 'exposes')
      .find(({ to }) => /\.Map[A-Z]\w*(\(|$)/.test(pathOf(to)));
    return (
      behavior && identifierOf(this.design.elements.get(behavior.to)!.name)
    );
  }

  private registerIn(root: string, like: RegExp, call: string): void {
    const { dir } = this.types.layout.placeOf(root);
    const module = this.files
      .find(dir, (path) => path.endsWith('.cs'))
      .find((path) =>
        /static IServiceCollection Add\w+\(this/.test(this.files.read(path)),
      );
    const known = module ? this.files.read(module) : '';
    const text =
      afterLast(known, new RegExp(`\\n\\s+${like.source}.*`), call) ??
      first(known, call);
    if (!module || !text) {
      this.files.byHand.push(`Register ${call} in the container.`);
      return;
    }
    if (this.files.read(module).includes(call)) return;
    this.files.edit(module, (source) => {
      source.text = text;
      source.use(
        this.types.usingsOf(
          source.text.slice(source.text.indexOf('IServiceCollection')),
        ),
      );
    });
  }
}

function first(text: string, call: string): string | undefined {
  const group = call.startsWith('.AddBehaviorsOf')
    ? 'AddUseCases'
    : call.includes(', ')
      ? 'AddAdapters'
      : 'AddDomainServices';
  const empty = `${group}(this IServiceCollection services) => services;`;
  const rest =
    group === 'AddUseCases'
      ? '\n        .DecorateUseCasesOutermostFirst(typeof(ValidatingUseCase<,>), typeof(TransactionalUseCase<,>))'
      : '';
  return text.includes(empty)
    ? text.replace(empty, `${empty.slice(0, -1)}\n        ${call}${rest};`)
    : undefined;
}

function afterLast(
  text: string,
  like: RegExp,
  call: string,
): string | undefined {
  const last = [...text.matchAll(new RegExp(like.source, 'g'))].at(-1);
  if (!last) return undefined;
  const end = text.indexOf('\n', last.index + 1);
  const line = text.slice(last.index, end);
  const margin = /^\n(\s*)/.exec(line)![1];
  const closes = line.endsWith(';');
  return `${text.slice(0, last.index)}${closes ? line.slice(0, -1) : line}\n${margin}${call}${closes ? ';' : ''}${text.slice(end)}`;
}
