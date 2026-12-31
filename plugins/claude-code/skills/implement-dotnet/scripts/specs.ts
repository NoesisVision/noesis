import { join } from 'node:path';
import {
  camel,
  identifierOf,
  indent,
  literal,
  nameArgument,
  wrapped,
} from './csharp.ts';
import { type Design, type Element, pathOf, type Step } from './design.ts';
import type { Files } from './files.ts';
import type { Place } from './layout.ts';
import {
  governorOf,
  governorsOf,
  isNotFound,
  isRefusal,
  newScenariosOf,
  shortNameOf,
  type Plan,
} from './plan.ts';
import { literally, moduleOf, parametersOf, type Types } from './types.ts';

interface Level {
  fixture: string;
  suffix: string;
  namespace: string;
}

interface Spec {
  name: string;
  file: string;
  driver: string;
  module: string;
}

export class Specs {
  constructor(
    private readonly design: Design,
    private readonly types: Types,
    private readonly plan: Plan,
    private readonly files: Files,
  ) {}

  write(): void {
    for (const [path, target] of Object.entries(this.plan.specs)) {
      const rule = this.design.elements.get(`rule|${path}`);
      if (rule) this.writeRules(rule, target);
      else
        this.writeProcess(
          this.design.elements.get(`manual_process|${path}`)!,
          target,
        );
    }
    this.listUnwritten();
    for (const actor of this.design.changed(
      'actor',
      'added',
      'modified',
      'unchanged',
    ))
      this.declareActor(actor);
  }

  private listUnwritten(): void {
    const written = Object.keys(this.plan.specs)
      .flatMap((path) => [`rule|${path}`, `manual_process|${path}`])
      .map((id) => this.design.elements.get(id))
      .filter((owner) => owner !== undefined)
      .flatMap((owner) => newScenariosOf(this.design, owner));
    for (const scenario of this.design.changed('scenario', 'added'))
      if (!written.includes(scenario))
        this.files.byHand.push(`Write the scenario "${pathOf(scenario.id)}".`);
  }

  private writeRules(rule: Element, target: string): void {
    const first = governorOf(this.design, rule.id);
    if (!first)
      this.files.byHand.push(
        `Specify the rule "${rule.name}": no behavior governs it.`,
      );
    const scenarios = newScenariosOf(this.design, rule);
    for (const governor of governorsOf(this.design, rule.id)) {
      const name = shortNameOf(governor);
      const own = scenarios.filter(
        ({ id }) => (this.plan.governors[pathOf(id)] ?? name) === name,
      );
      if (own.length > 0)
        this.writeRule(rule, target, governor, own, governor === first);
    }
  }

  private writeRule(
    rule: Element,
    target: string,
    governor: string,
    scenarios: Element[],
    isFirst: boolean,
  ): void {
    const behavior = this.design.elements.get(governor)!;
    const module = moduleOf(this.design.blockOf(governor)!);
    const isDriven =
      this.design.isUseCase(behavior.id) ||
      this.design.isEventHandler(behavior.id);
    const spec = this.specOf(
      target,
      this.types.layout.specsOf(module),
      isDriven,
      module,
    );
    if (this.isStatic(behavior)) {
      this.writeFacts(spec, rule);
      return;
    }
    const field = this.declare(governor);
    const type = this.ruleTypeIn(spec.file, field) ?? this.ruleType(governor);
    const on = isDriven
      ? `Via(${spec.driver}, TestContext.Current.CancellationToken)`
      : 'On(TODO)';
    const name = isFirst
      ? identifierOf(rule.name)
      : `${identifierOf(rule.name)}In${this.types.signatureOf(governor).name}`;
    const start = `.Rule(${name}).${on}`;
    const fields =
      rule.change === 'added' || !isFirst
        ? [this.ruleField(rule, type, field, name)]
        : [];
    const refusal = this.refusalOf(rule) ?? 'TODO';
    this.fill(
      spec,
      fields,
      scenarios.map((scenario) => this.scenario(scenario, start, refusal)),
    );
  }

  private writeProcess(process: Element, target: string): void {
    const invoked = this.design
      .from(process.id, 'manual_process_invokes_behavior')
      .map(({ to }) => to);
    const first = this.design.blockOf(invoked[0] ?? '');
    if (!first) {
      this.files.byHand.push(
        `Specify the manual process "${process.name}": it invokes no behavior.`,
      );
      return;
    }
    for (const behavior of invoked) this.declare(behavior);
    const module = moduleOf(first);
    const spec = this.specOf(
      target,
      this.types.layout.specsOf(module),
      true,
      module,
    );
    const field = identifierOf(process.name);
    const start = `.ManualProcess(${field}).Via(${spec.driver}, TestContext.Current.CancellationToken)`;
    const declared = `private static readonly ManualProcess ${field} = Bdd.ManualProcess(${nameArgument(process.name)});`;
    this.fill(
      spec,
      process.change === 'added' ? [declared] : [],
      newScenariosOf(this.design, process).map((scenario) =>
        this.scenario(scenario, start, 'TODO'),
      ),
    );
  }

  private specOf(
    target: string,
    place: Place,
    isDriven: boolean,
    module: string,
  ): Spec {
    const [name = '', level] = target.split(',').map((part) => part.trim());
    const file = this.fileOf(name, place);
    const other = isDriven ? '.On(' : '.Via(';
    if (this.files.exists(file) && this.files.read(file).includes(other))
      throw new Error(
        `The spec class ${name} is for ${isDriven ? 'the behaviors of a block' : 'use cases'}: give the others a class of their own.`,
      );
    const known = this.files.exists(file)
      ? /\.Via\(([\w.]+)/.exec(this.files.read(file))?.[1]
      : undefined;
    const levels = this.levelsOf(module);
    const only = level
      ? levels.find(({ suffix }) => !/Api|Ui/i.test(suffix))
      : undefined;
    const application =
      only && camel(only.fixture.slice(0, -only.suffix.length));
    if (!this.files.exists(file)) {
      const head =
        isDriven && !only
          ? `public abstract class ${name}(Driver driver)`
          : `public sealed class ${name}`;
      const fixture =
        isDriven && only
          ? `(${only.fixture} ${application}) : IClassFixture<${only.fixture}>`
          : '';
      this.files.write(
        file,
        `namespace ${place.namespace};\n\n${head}${fixture}\n{\n}\n`,
      );
      if (fixture)
        this.files.edit(file, (source) => source.use([only!.namespace]));
      else if (isDriven) this.writeLevels(name, place, levels);
      if (isDriven && (level ? !only : levels.length === 0))
        this.files.byHand.push(
          `${name} runs nowhere: no fixture "…At…Level" for it was found in the specs. Derive a class from it for each way the project runs use cases.`,
        );
    }
    return {
      name,
      file,
      driver: known ?? (application ? `${application}.Driver` : 'driver'),
      module,
    };
  }

  private fill(
    { name, file, module }: Spec,
    fields: string[],
    scenarios: string[],
  ): void {
    this.files.edit(file, (source) => {
      for (const field of fields) {
        const last = [
          ...source.text.matchAll(/=\s+Bdd\.(?:Rule|ManualProcess)\(/g),
        ].at(-1);
        if (!last) source.append(name, field);
        else {
          const end = source.text.indexOf(';', last.index) + 1;
          source.text = `${source.text.slice(0, end)}\n\n${indent(field)}${source.text.slice(end)}`;
        }
      }
      for (const scenario of scenarios) source.append(name, scenario);
      const text = [...fields, ...scenarios].join('\n');
      source.use([
        ...this.types.usingsOf(text),
        this.types.layout.placeOf(module).namespace,
      ]);
    });
  }

  private writeFacts({ name, file, module }: Spec, rule: Element): void {
    this.files.byHand.push(
      `Rule "${rule.name}" is governed by a static method, which the BDD toolkit cannot name: ${name} tests it with plain facts, and the scan will miss it.`,
    );
    this.files.edit(file, (source) => {
      for (const scenario of newScenariosOf(this.design, rule))
        source.append(
          name,
          `[Fact]\npublic void ${identifierOf(scenario.name)}() => TODO();`,
        );
      source.use([this.types.layout.placeOf(module).namespace]);
    });
  }

  private writeLevels(name: string, place: Place, levels: Level[]): void {
    for (const { fixture, suffix, namespace } of levels) {
      const parameter = camel(fixture.slice(0, -suffix.length));
      this.files.write(
        join(place.dir, `${name}${suffix}.cs`),
        `using ${namespace};\n\nnamespace ${place.namespace};\n\npublic sealed class ${name}${suffix}(${fixture} ${parameter})\n    : ${name}(${parameter}.Driver), IClassFixture<${fixture}>;\n`,
      );
    }
  }

  private levelsOf(module: string): Level[] {
    const { layout } = this.types;
    const root = module.split('.')[0]!;
    const own = this.fixturesOf(root);
    const [model] = layout.roots;
    if (own.length > 0 || root === model) return own;
    const renamed = (text: string) =>
      text.replace(new RegExp(`(?<=^|\\.)${model}(?=[.A-Z]|$)`, 'g'), root);
    return this.fixturesOf(model!).map(({ fixture, suffix, namespace }) => ({
      fixture: renamed(fixture),
      suffix,
      namespace: renamed(namespace),
    }));
  }

  private fixturesOf(root: string): Level[] {
    const { dir } = this.types.layout.specsOf(root);
    return this.files
      .find(dir, (path) => /At\w+Level\.cs$/.test(path))
      .map((path) => ({ path, text: this.files.read(path) }))
      .filter(({ text }) => !text.includes('IClassFixture<'))
      .map(({ path, text }) => {
        const fixture = path.split('/').at(-1)!.replace(/\.cs$/, '');
        return {
          fixture,
          suffix: /At[A-Z]\w*Level$/.exec(fixture)![0],
          namespace: /^namespace ([\w.]+);/m.exec(text)![1]!,
        };
      });
  }

  private ruleTypeIn(file: string, field: string): string | undefined {
    const declarations = this.files
      .read(file)
      .matchAll(
        /static readonly ([^=;]+?)\s+\w+\s*=\s*Bdd\.Rule\([^;]*?\)\s*\.For\(([\w.]+)\)/g,
      );
    return [...declarations]
      .find(([, , known]) => known === field)?.[1]
      ?.replaceAll('\n    ', '\n');
  }

  private ruleType(behavior: string): string {
    const { input, output } = this.shapeOf(behavior);
    const type = `Rule<${input}, ${output}>`;
    return type.length <= 60 ? type : `Rule<\n    ${input},\n    ${output}>`;
  }

  private ruleField(
    rule: Element,
    type: string,
    field: string,
    as: string,
  ): string {
    const kind = `RuleKind.${identifierOf(rule.kind!.replaceAll('_', ' '))}`;
    const name =
      as === identifierOf(rule.name)
        ? nameArgument(rule.name)
        : literal(rule.name);
    const declared = `Bdd.Rule(${[kind, name].filter(Boolean).join(', ')})`;
    const separator = declared.length + field.length > 110 ? '\n        ' : '';
    return `private static readonly ${type} ${as} =\n    ${declared}${separator}.For(${field});`;
  }

  private refusalOf({ id }: Element): string | undefined {
    const planned = this.plan.refusals[pathOf(id)]?.split(':')[0]!.trim();
    return planned === 'none' ? undefined : planned;
  }

  private scenario(scenario: Element, start: string, refusal: string): string {
    const own = this.refusalOf(scenario);
    const steps = (scenario.steps ?? []).map((step, index, all) =>
      own && step.kind === 'then' && all[index - 1]?.kind === 'when'
        ? `.ThenThrows<${own}>(${literal(step.text)})`
        : this.step(step, all[index - 1], refusal),
    );
    const name = nameArgument(scenario.name);
    const wide = name.length > 60 ? `\n        ${name}` : name;
    const head = `[Fact]\npublic Task ${identifierOf(scenario.name)}() => Bdd.Scenario(${wide})`;
    return `${head}\n${indent([start, ...steps].join('\n'))};`;
  }

  private step(
    step: Step,
    previous: Step | undefined,
    refusal: string,
  ): string {
    if (isRefusal(step) && previous?.kind === 'when')
      return `.ThenThrows<${isNotFound(step) ? 'NotFoundException' : refusal}>(${literal(step.text)})`;
    const stage =
      step.kind === previous?.kind
        ? 'And'
        : `${step.kind[0]!.toUpperCase()}${step.kind.slice(1)}`;
    return `.${stage}(${literal(step.text)}, TODO)`;
  }

  private declare(behavior: string): string {
    const block = this.design.blockOf(behavior)!;
    const subject = this.types.nameOf(block);
    const type = `${subject.replaceAll('.', '')}Behaviors`;
    const place = this.types.layout.specsOf(moduleOf(block));
    const file = join(place.dir, `${type}.cs`);
    if (!this.files.exists(file))
      this.files.write(
        file,
        `namespace ${place.namespace};\n\ninternal static class ${type}\n{\n}\n`,
      );
    const known = this.declaredIn(this.files.read(file), behavior);
    if (known) return `${type}.${known}`;
    const { name } = this.types.signatureOf(behavior);
    const field = this.behaviorField(behavior, block);
    this.files.edit(file, (source) => {
      source.append(type, field);
      source.use([
        ...this.types.usingsOf(field),
        this.types.layout.placeOf(moduleOf(block)).namespace,
      ]);
    });
    return `${type}.${name}`;
  }

  private declaredIn(text: string, behavior: string): string | undefined {
    const { name, parameters } = this.types.signatureOf(behavior, true);
    const block = this.design.blockOf(behavior)!;
    const call = this.design.isUseCase(behavior)
      ? `(${this.types.nameOf(block)}.${name})`
      : `.${this.methodNameOf(behavior)}(`;
    return [
      ...text.matchAll(/public static readonly [^=;]+? (\w+)\s*=([^;]+);/g),
    ].find(
      ([, field, body]) =>
        body!.includes(call) &&
        (!this.design.isEventHandler(behavior) || field === name) &&
        parameters.every(
          ({ type }) =>
            call.startsWith('(') || takes(body!, type.split('.').at(-1)!),
        ),
    )?.[1];
  }

  private behaviorField(behavior: string, block: string): string {
    const { name, parameters } = this.types.signatureOf(behavior, true);
    const { input, output } = this.shapeOf(behavior);
    const line = `Behavior<${input}, ${output}>`;
    const type =
      line.length <= 60 ? line : `Behavior<\n    ${input},\n    ${output}>`;
    const head = `public static readonly ${type} ${name} =\n    Bdd.Behavior(`;
    if (this.design.isUseCase(behavior))
      return `${head}${this.types.nameOf(block)}.${name});`;
    const subject = `${this.types.nameOf(block)} ${camel(this.types.simpleNameOf(block))}`;
    const call = `${camel(this.types.simpleNameOf(block))}.${this.methodNameOf(behavior)}(${parameters.map((each) => each.name).join(', ')})`;
    const taken = wrapped('', [subject, ...parametersOf(parameters)], ' =>');
    return `${head}${taken.replaceAll('\n', '\n    ')}\n        ${call});`;
  }

  private methodNameOf(behavior: string): string {
    return this.design.isEventHandler(behavior)
      ? 'Handle'
      : this.types.signatureOf(behavior).name;
  }

  private shapeOf(behavior: string): { input: string; output: string } {
    const { parameters, output } = this.types.signatureOf(behavior, true);
    const isUseCase = this.design.isUseCase(behavior);
    const inputs =
      isUseCase && parameters.length === 0
        ? [this.types.inputOf(behavior)]
        : parameters.map(({ type }) => type);
    const none = isUseCase ? 'Unit' : 'Nothing';
    return {
      input: inputs.length > 1 ? `(${inputs.join(', ')})` : (inputs[0] ?? none),
      output: output ?? none,
    };
  }

  private declareActor(actor: Element): void {
    const modules = this.design
      .from(actor.id, 'actor_invokes_behavior')
      .filter(({ change }) => change === 'added')
      .map(({ to }) => moduleOf(this.design.blockOf(to)!).split('.')[0]!);
    for (const root of new Set(modules)) this.declareActorIn(root, actor);
  }

  private declareActorIn(root: string, { name }: Element): void {
    const { dir } = this.types.layout.specsOf(root);
    const file = this.files.find(dir, (path) => path.endsWith('Actors.cs'))[0];
    const field = `public static readonly Actor ${identifierOf(name)} = Bdd.Actor(${nameArgument(name)});`;
    if (!file)
      this.files.byHand.push(`Declare the actor "${name}" in the specs.`);
    else if (!this.files.read(file).includes(` ${identifierOf(name)} =`))
      this.files.edit(file, (source) => {
        const end = source.text.lastIndexOf(');') + 2;
        if (end < 2) source.append('Actors', field);
        else
          source.text = `${source.text.slice(0, end)}\n    ${field}${source.text.slice(end)}`;
      });
  }

  private fileOf(name: string, place: Place): string {
    return (
      this.files.find(this.types.layout.specsRootOf(place), (path) =>
        path.endsWith(`/${name}.cs`),
      )[0] ?? join(place.dir, `${name}.cs`)
    );
  }

  private isStatic(behavior: Element): boolean {
    return (
      !this.design.isUseCase(behavior.id) &&
      !this.design.isEventHandler(behavior.id) &&
      this.types.signatureOf(behavior.id).isStatic
    );
  }
}

const takes = (body: string, type: string): boolean =>
  new RegExp(`(?<![\\w<])${literally(type)}\\s+\\w`).test(body);
