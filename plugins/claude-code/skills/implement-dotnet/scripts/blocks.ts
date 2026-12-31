import {
  camel,
  definitionAttribute,
  identifierOf,
  indent,
  kebab,
  literal,
  sentenceOf,
  wrapped,
} from './csharp.ts';
import { type Design, type Element, pathOf, type Relation } from './design.ts';
import { isEnum, isRefusalBlock, type Plan } from './plan.ts';
import {
  moduleOf,
  type Parameter,
  parametersOf,
  returnTypeOf,
  type Signature,
  type Types,
} from './types.ts';

const HOLE = 'throw new NotImplementedException()';

const LAYERS: Record<string, string> = {
  application_service: 'Application',
  command: 'Application',
  query: 'Application',
  event: 'Application',
  dto: 'Application',
  gateway: 'Application',
  publisher: 'Application',
  in_adapter: 'Adapters',
  out_adapter: 'Adapters',
  technical_service: 'Adapters',
};

interface StateChange {
  name: string;
  parameters: string;
  definition?: string | null;
}

export class Blocks {
  constructor(
    private readonly design: Design,
    private readonly types: Types,
    private readonly plan: Plan,
  ) {}

  declarationOf(block: Element): string {
    const parts = this.types.nameOf(block.id).split('.');
    const body = this.bodyOf(block, parts.at(-1)!);
    const declared = [
      ...this.attributesOf(block, parts.length === 1),
      body,
    ].join('\n');
    return parts.length === 1
      ? declared
      : `internal sealed partial class ${parts[0]}\n{\n${indent(declared)}\n}`;
  }

  stateChangesOf(aggregate: Element): string | undefined {
    const changes = this.changesOf(aggregate);
    if (changes.length === 0 || aggregate.change !== 'added') return undefined;
    const names = changes.map(({ name }) => name);
    const cases = changes.map((change) => this.stateChange(change));
    const union = `[Event]\n${wrapped('public readonly union StateChanged', names, ' : StateChange;')}`;
    return `internal sealed partial class ${identifierOf(aggregate.name)}\n{\n${indent([union, ...cases].join('\n\n'))}\n}`;
  }

  changesOf({ id }: Element): StateChange[] {
    const planned = this.plan.stateChanges[pathOf(id)];
    return [
      ...this.design.stateChangesOf(id).map((change) => ({
        name: this.types.simpleNameOf(change.id),
        parameters: parametersOf(this.types.state(change.id)).join(', '),
        definition: change.definition,
      })),
      ...Object.entries(planned === '?' ? {} : (planned ?? {})).map(
        ([name, parameters]) => ({ name, parameters }),
      ),
    ];
  }

  stateChange({ name, parameters, definition }: StateChange): string {
    return [
      '[Event]',
      ...definitionAttribute(definition),
      `public sealed record ${name}(${parameters});`,
    ].join('\n');
  }

  methodOf(behavior: Element, block: Element): string {
    const signature = this.types.signatureOf(behavior.id);
    if (block.type === 'application_service')
      return this.useCase(behavior, block, signature);
    if (block.type === 'in_adapter' && /^Map[A-Z]/.test(signature.name))
      return [
        ...definitionAttribute(behavior.definition),
        this.endpoints(signature, block),
      ].join('\n');
    const isContract = this.isInterface(block);
    const attributes = this.isAdapterOf(block)
      ? []
      : definitionAttribute(behavior.definition);
    const access = isContract
      ? ''
      : `public ${signature.isStatic ? 'static ' : ''}`;
    const head = `${access}${returnTypeOf(signature)} ${signature.name}`;
    const line = wrapped(
      head,
      parametersOf(signature.parameters),
      isContract ? ';' : ` => ${HOLE};`,
    );
    return [
      ...attributes,
      line.replaceAll(`<${this.types.nameOf(block.id)}.`, '<'),
    ].join('\n');
  }

  stateOf(block: Element, slot: Relation): string {
    const type = this.types.typeOf(slot, moduleOf(block.id));
    if (block.type === 'application_service')
      return `private static readonly ${type} ${slot.name} = TODO;`;
    if (this.identityOf(block) === slot.name)
      return slot.name === 'Id' ? '' : `public ${type} ${slot.name} => Id;`;
    return `private ${type} ${slot.name} { get; set; }${type.startsWith('ImmutableArray<') ? ' = [];' : ''}`;
  }

  private bodyOf(block: Element, name: string): string {
    const state = this.types.state(block.id);
    switch (block.type) {
      case 'value_object':
        return this.valueObject(block, name, state);
      case 'command':
      case 'query':
        return this.input(block, name, state);
      case 'event':
        return this.event(block, name, state);
      case 'dto':
        return this.positional('internal sealed record', block, name, state);
      case 'aggregate':
        return this.aggregate(block, name);
      case 'entity':
        return this.withMembers(
          `internal sealed class ${name} : Entity<TODO>`,
          [...this.propertiesOf(block), ...this.methodsOf(block)],
        );
      case 'application_service':
        return this.applicationService(block, name);
      default:
        return this.isInterface(block)
          ? this.contract(block, name)
          : this.service(block, name);
    }
  }

  private valueObject(
    block: Element,
    name: string,
    state: Parameter[],
  ): string {
    const path = pathOf(block.id);
    const base = this.plan.errors[path];
    if (base && isRefusalBlock(this.design, block))
      return refusalClass(name, base, block.definition);
    const values = this.plan.enums[path];
    if (
      Array.isArray(values) &&
      values.length > 0 &&
      isEnum(this.design, block)
    )
      return `internal enum ${name}\n{\n${indent(values.map((value) => `[StoredAs("${value}")] ${value}`).join(',\n'))}\n}`;
    const [single] = state;
    if (
      state.length === 1 &&
      single!.name === 'Value' &&
      !/[?<]/.test(single!.type)
    )
      return this.singleValue(block, name, single!.type);
    return this.positional(
      'internal readonly record struct',
      block,
      name,
      state,
    );
  }

  private singleValue(block: Element, name: string, type: string): string {
    const isId = type === 'Guid';
    const what = sentenceOf(name).toLowerCase();
    const article = /^[aeiou]/.test(what) ? 'An' : 'A';
    const check = isId
      ? `value != Guid.Empty\n        ? value\n        : throw new InvalidValueError("${article} ${what} cannot be empty.", code: "empty-id");`
      : HOLE;
    const ready: Record<string, string> = {
      New: `public static ${name} New() => new(Guid.CreateVersion7());`,
      TryParse: `public static bool TryParse(string? text, out ${name} id) => ValueObjects.TryParse<${name}, Guid>(text, out id);`,
    };
    const designed = this.design
      .from(block.id, 'exposes')
      .map(({ to }) => this.design.elements.get(to)!);
    const generated = Object.entries(isId ? ready : {}).flatMap(
      ([method, code]) => {
        const own = designed.find((each) => identifierOf(each.name) === method);
        return own || method === 'TryParse'
          ? [[...definitionAttribute(own?.definition), code].join('\n')]
          : [];
      },
    );
    const methods = this.methodsOf(block).filter(
      (method) => !isId || !/ (New|TryParse)\(/.test(method),
    );
    return this.withMembers(
      `internal readonly record struct ${name} : ValueObject<${type}>`,
      [
        `public ${type} Value\n{\n    get;\n    init => ${isId ? `field = ${check}` : `${check};`}\n}`,
        `public ${name}(${type} value) => Value = value;`,
        ...generated,
        ...methods,
        `public override string ToString() => Value${textCallOf(type)};`,
      ],
    );
  }

  private input(block: Element, name: string, state: Parameter[]): string {
    const base = block.type === 'command' ? 'Command' : 'Query';
    const required = state.filter(
      ({ type }, index) =>
        /^(Guid|\w+Id)$/.test(type) ||
        this.isText(this.design.from(block.id, 'has_state')[index]!),
    );
    const rules = required.map(
      ({ name: property }) =>
        `RuleFor(${camel(base)} => ${camel(base)}.${property}).NotEmpty();`,
    );
    const isOpen = state.some(
      (each) => !required.includes(each) && !/\?$|^bool$/.test(each.type),
    );
    const others = isOpen ? [`${HOLE};`] : [];
    const checks = [...rules, ...others];
    const constructor =
      checks.length === 1 && rules.length === 1
        ? `public Validator() => ${rules[0]}`
        : `public Validator()\n{\n${indent(checks.join('\n'))}\n}`;
    const designed = this.design.elements.get(
      `${block.id} Validator`,
    )?.definition;
    const attributes = [
      '[TechnicalService]',
      ...definitionAttribute(designed),
    ].join('\n');
    const validator = `${attributes}\npublic sealed class Validator : AbstractValidator<${name}>\n{\n${indent(constructor)}\n}`;
    const head = `internal sealed record ${name}`;
    if (state.length === 0) return `${head} : ${base};`;
    const optional = state.findLastIndex(({ type }) => !type.endsWith('?')) + 1;
    const parameters = parametersOf(state).map((each, index) =>
      index < optional ? each : `${each} = null`,
    );
    if (checks.length === 0)
      return `${wrapped(head, parameters, ` : ${base}`)};`;
    return `${wrapped(head, parameters, ` : ${base}`)}\n{\n${indent(validator)}\n}`;
  }

  private isText({ to, cardinality }: Relation): boolean {
    const state = this.design.from(to, 'has_state');
    return (
      cardinality === '1' &&
      state.length === 1 &&
      ['primitive|string', 'primitive|uuid'].includes(state[0]!.to)
    );
  }

  private event(block: Element, name: string, state: Parameter[]): string {
    const [base] = this.design.from(block.id, 'extends');
    const parent = base
      ? this.types.refer(base.to, moduleOf(block.id))
      : 'Event';
    if (this.design.to(block.id, 'extends').length > 0)
      return this.withMembers(`internal interface ${name} : ${parent}`, [
        state
          .map(({ name: property, type }) => `${type} ${property} { get; }`)
          .join('\n'),
      ]);
    return wrapped(
      `internal sealed record ${name}`,
      parametersOf(state),
      ` : ${parent};`,
    );
  }

  private positional(
    kind: string,
    block: Element,
    name: string,
    state: Parameter[],
  ): string {
    const head = wrapped(`${kind} ${name}`, parametersOf(state), '');
    const methods = this.methodsOf(block);
    return methods.length === 0 ? `${head};` : this.withMembers(head, methods);
  }

  private aggregate(block: Element, name: string): string {
    const id =
      this.types
        .state(block.id)
        .find((each) => each.name === this.identityOf(block))?.type ?? 'TODO';
    const variable = camel(name);
    return this.withMembers(
      `internal sealed partial class ${name} : RootEntity<${id}, ${name}.StateChanged>`,
      [
        ...this.propertiesOf(block),
        `private ${name}(${id} id) : base(id) { }`,
        `public static ${name} RestoreFrom(${id} id, IEnumerable<StateChanged> stateChanges)\n{\n    var ${variable} = new ${name}(id);\n    ${variable}.Replay(stateChanges);\n    return ${variable};\n}`,
        ...this.methodsOf(block, true),
        `protected override void Apply(StateChanged stateChange)\n{\n    switch (stateChange)\n    {\n${indent(this.applied(block), 2)}\n        default: throw new DesignError($"{stateChange} is not applied to ${article(name)}.");\n    }\n}`,
        ...this.methodsOf(block, false),
      ],
    );
  }

  private applied(block: Element): string {
    return this.changesOf(block)
      .map(({ name }) => `case ${name} ${camel(name)}: ${HOLE};`)
      .join('\n');
  }

  private applicationService(block: Element, name: string): string {
    const events = this.eventsHandledBy(block);
    const constants = this.design
      .from(block.id, 'has_state')
      .map((slot) => this.stateOf(block, slot));
    if (events.length === 0)
      return this.withMembers(`internal static class ${name}`, [
        ...constants,
        ...this.methodsOf(block),
      ]);
    const subscribed = events
      .map(
        (event) =>
          `EventSubscriber<${this.types.refer(event, moduleOf(block.id))}>`,
      )
      .join(', ');
    return this.withMembers(
      `${this.headOf(block, name)}\n    : ${subscribed}`,
      [
        ...constants,
        ...(events.length > 1
          ? [this.dispatch(events, moduleOf(block.id))]
          : []),
        ...this.methodsOf(block),
      ],
    );
  }

  private dispatch(events: readonly string[], module: string): string {
    const arms = events.map((event) => {
      const type = this.types.refer(event, module);
      const known = camel(type.split('.').slice(-2).join(''));
      return `${type} ${known} => Handle(${known}),`;
    });
    return `[ExcludeFromScan]\npublic Task Handle(Message message) => message switch\n{\n${indent(arms.join('\n'))}\n    _ => throw new DesignError($"{message} is not handled here.")\n};`;
  }

  private useCase(
    behavior: Element,
    block: Element,
    signature: Signature,
  ): string {
    const attributes = [
      `[Behavior(${literal(behavior.name)})]`,
      ...definitionAttribute(behavior.definition),
    ];
    const [input] = signature.parameters;
    if (this.eventsHandledBy(block).length > 0)
      return [
        ...attributes,
        `public Task Handle(${input!.type} ${input!.name}) => ${HOLE};`,
      ].join('\n');
    const useCase = `UseCase<${this.types.inputOf(behavior.id)}, ${signature.output ?? 'Unit'}>`;
    const [slot] = this.design.from(behavior.id, 'has_input');
    const parameter = slot
      ? ({ command: 'command', query: 'query', event: 'domainEvent' }[
          this.design.typeOf(slot.to)!
        ] ?? 'input')
      : '_';
    const dependencies = parametersOf(this.types.dependenciesOf(behavior.id));
    return [
      ...attributes,
      wrapped(
        `public static ${useCase} ${signature.name}`,
        dependencies,
        ` => ${parameter} =>\n    ${HOLE};`,
      ),
    ].join('\n');
  }

  private endpoints({ name }: Signature, block: Element): string {
    return endpointsMethod(name, moduleOf(block.id));
  }

  private service(block: Element, name: string): string {
    if (
      this.design
        .from(block.id, 'exposes')
        .some(({ to }) => /\.Map[A-Z]\w*(\(|$)/.test(to)) &&
      block.type === 'in_adapter'
    )
      return this.withMembers(
        `public static class ${name}`,
        this.methodsOf(block),
      );
    const contracts = this.design
      .from(block.id, 'extends')
      .map(({ to }) => this.types.refer(to, moduleOf(block.id)));
    const base = contracts.length > 0 ? ` : ${contracts.join(', ')}` : '';
    return this.withMembers(
      `${this.headOf(block, name)}${base}`,
      this.methodsOf(block),
    );
  }

  private headOf(block: Element, name: string): string {
    const dependencies = this.types.dependenciesOfBlock(block.id);
    const head = `internal sealed class ${name}`;
    return dependencies.length === 0
      ? head
      : wrapped(head, parametersOf(dependencies), '');
  }

  private contract(block: Element, name: string): string {
    const access = this.types.nameOf(block.id).includes('.')
      ? 'public'
      : 'internal';
    return this.withMembers(`${access} interface ${name}`, [
      this.methodsOf(block).join('\n'),
    ]);
  }

  private withMembers(head: string, members: readonly string[]): string {
    const written = members.filter((member) => member !== '');
    return written.length === 0
      ? `${head};`
      : `${head}\n{\n${indent(written.join('\n\n'))}\n}`;
  }

  private propertiesOf(block: Element): string[] {
    const properties = this.design
      .from(block.id, 'has_state')
      .map((slot) => this.stateOf(block, slot));
    return [properties.filter(Boolean).join('\n')];
  }

  inputFor(useCase: Element): string {
    const role = /^(Get|List|Find|Show|Search|Look)\b/.test(useCase.name)
      ? 'Query'
      : 'Command';
    return `[Layer("Application")]\n[${role}]\ninternal sealed record ${this.types.inputOf(useCase.id)} : ${role};`;
  }

  private methodsOf(block: Element, isStatic?: boolean): string[] {
    return this.design
      .from(block.id, 'exposes')
      .filter(
        ({ to }) =>
          isStatic === undefined ||
          this.types.signatureOf(to).isStatic === isStatic,
      )
      .map(({ to }) => this.methodOf(this.design.elements.get(to)!, block));
  }

  private eventsHandledBy(block: Element): string[] {
    if (!this.design.handlesEvents(block.id)) return [];
    return this.design
      .from(block.id, 'exposes')
      .flatMap(({ to }) => this.design.from(to, 'has_input'))
      .map(({ to }) => to)
      .filter((to) => this.design.typeOf(to) === 'event');
  }

  private identityOf(block: Element): string | undefined {
    return this.plan.ids[pathOf(block.id)];
  }

  private isInterface({ id, type }: Element): boolean {
    if (['repository', 'gateway', 'provider', 'publisher'].includes(type!))
      return true;
    return this.design.to(id, 'extends').length > 0;
  }

  private isAdapterOf({ id, type }: Element): boolean {
    return type === 'out_adapter' && this.design.from(id, 'extends').length > 0;
  }

  private attributesOf(block: Element, isOuter: boolean): string[] {
    const stereotype = `[${identifierOf(block.type!.replaceAll('_', ' '))}]`;
    const connects =
      block.type === 'out_adapter' ? this.connectionOf(block) : [];
    return [
      ...(isOuter ? [`[Layer("${this.layerOf(block)}")]`] : []),
      stereotype,
      ...connects,
      ...definitionAttribute(block.definition),
    ];
  }

  private connectionOf(block: Element): string[] {
    return block.name.startsWith('Sql')
      ? [`[ConnectsTo("${this.types.layout.databaseOf(block.id) ?? 'TODO'}")]`]
      : [];
  }

  private layerOf(block: Element): string {
    const isOfDomain =
      block.type === 'event' &&
      this.design
        .to(block.id, 'has_output')
        .some(
          ({ from }) =>
            this.design.typeOf(this.design.blockOf(from) ?? '') === 'aggregate',
        );
    if (isOfDomain) return 'Domain';
    if (block.type !== 'repository') return LAYERS[block.type!] ?? 'Domain';
    const readsDetails = this.design
      .from(block.id, 'exposes')
      .some(({ to }) =>
        this.design
          .from(to, 'has_output')
          .some((slot) => this.design.typeOf(slot.to) === 'dto'),
      );
    return readsDetails ? 'Application' : 'Domain';
  }
}

const textCallOf = (type: string): string => {
  if (type === 'string') return '';
  return /^(?:int|long|decimal|double)$/.test(type)
    ? '.ToString(CultureInfo.InvariantCulture)'
    : '.ToString()';
};

export function refusalClass(
  name: string,
  base: string,
  message: string | null | undefined,
): string {
  const text = message ? literal(message) : 'TODO';
  return wrapped(
    `internal sealed class ${name}() : ${base}`,
    [text, `code: "${kebab(name)}"`],
    ';',
  );
}

export function endpointsMethod(name: string, module: string): string {
  const area = module.split('.').at(-1)!;
  const group = `var ${camel(area)} = api.MapGroup("/${kebab(area)}")\n    .WithTags("${sentenceOf(area)}");`;
  return `public static IEndpointRouteBuilder ${name}(this IEndpointRouteBuilder api)\n{\n${indent(group)}\n    return api;\n}`;
}

const article = (name: string): string => {
  const sentence = sentenceOf(name).toLowerCase();
  return `${/^[aeiou]/.test(sentence) ? 'an' : 'a'} ${sentence}`;
};
