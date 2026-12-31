import { identifierOf } from './csharp.ts';
import { type Design, type Element, pathOf } from './design.ts';

export interface Plan {
  ids: Record<string, string>;
  enums: Record<string, string[] | '?'>;
  stateChanges: Record<string, Record<string, string> | '?'>;
  statics: Record<string, string>;
  errors: Record<string, string>;
  refusals: Record<string, string>;
  governors: Record<string, string>;
  routes: Record<string, string>;
  specs: Record<string, string>;
}

export const PLAN_HELP = `Fill every "?" and correct what a guess got wrong. Then run the script again.
  ids           aggregate: the property that identifies it
  enums         value object without state: its values, or [] when it is not an enum
  stateChanges  aggregate: each state change by name, with its C# parameters, e.g.
                {"Placed": "Instant PlacedOn", "Reopened": ""}
  statics       behavior that gives its own type: "static" when it needs no earlier one, else "instance"
  errors        refusal: OperationRefusedError (not allowed now) or InvalidValueError (never valid)
  refusals      rule with a refused scenario: the type thrown; InputValidationException when the validator of the
                input refuses it; a new one as "Name : OperationRefusedError" or "Name : InvalidValueError"; when its scenarios differ, the
                most common one, and correct the others in the specs. An entry for a single scenario: does its
                first "then" refuse? The type thrown, or "none"
  governors     scenario of a rule that governs several behaviors: the behavior its "when" runs
  routes        use case: "POST /path" or "none". The path is relative to the route group of its module: the one
                the project has, or a new one named after the module, such as /online-ordering.
                Type parameters as the project does: /{id:guid}
  specs         rule or process: the class of its scenarios, a noun phrase such as OrderPlacing.
                One that exists is extended. A class tests either use cases or the behaviors of one block.
                Specs of use cases run in the container and over HTTP. Write "OrderExpiry, application" when a
                step has no endpoint, such as passing time or reading announcements, or an input that JSON
                cannot carry; such a class cannot be shared with the others`;

export const helpOn = (entries: readonly string[]): string => {
  const parts = new Set(entries.map((entry) => entry.split(':')[0]));
  const [head, ...topics] = PLAN_HELP.split(/\n(?= {2}\w)/);
  const wanted = topics.filter((topic) =>
    parts.has(/^ {2}(\w+)/.exec(topic)![1]!),
  );
  return [head, ...wanted].join('\n');
};

export function draftOf(design: Design): Plan {
  const added = design.changed('building_block', 'added');
  const rules = touched(design, 'rule');
  return {
    ids: entries(
      added.filter(({ type }) => type === 'aggregate'),
      (block) => idGuess(design, block),
    ),
    enums: entries(
      added.filter((block) => isEnum(design, block)),
      enumGuess,
    ),
    stateChanges: entries(
      design
        .changed('building_block')
        .filter((block) => lacksStateChanges(design, block)),
      () => '?',
    ),
    statics: entries(
      design
        .changed('behavior', 'added')
        .filter((behavior) => isMaker(design, behavior)),
      ({ name }) => (FACTORY.test(name) ? 'static' : '?'),
    ),
    errors: entries(
      added.filter((block) => isRefusalBlock(design, block)),
      errorGuess,
    ),
    refusals: {
      ...entries(
        rules.filter((rule) =>
          newScenariosOf(design, rule).some(needsRefusalType),
        ),
        (rule) => refusalGuess(design, rule),
      ),
      ...entries(
        rules
          .filter(({ kind }) => kind === 'validation')
          .map((rule) => newScenariosOf(design, rule))
          .filter((scenarios) => !scenarios.some(hasRefusal))
          .flat(),
        () => '?',
      ),
    },
    governors: Object.fromEntries(
      rules
        .filter((rule) => governorsOf(design, rule.id).length > 1)
        .flatMap((rule) => newScenariosOf(design, rule))
        .map((scenario) => [
          pathOf(scenario.id),
          governorGuess(design, scenario),
        ]),
    ),
    routes: entries(useCasesOf(design), () => '?'),
    specs: {
      ...entries(
        rules.filter((rule) => newScenariosOf(design, rule).length > 0),
        (rule) => specsGuess(design, rule),
      ),
      ...entries(
        touched(design, 'manual_process').filter(
          (process) => newScenariosOf(design, process).length > 0,
        ),
        (process) =>
          classOf(newScenariosOf(design, process, 'unchanged')) ??
          `${identifierOf(process.name)}Process`,
      ),
    },
  };
}

export const missingIn = (plan: Plan, design: Design): string[] =>
  Object.entries(draftOf(design)).flatMap(([part, wanted]) =>
    Object.keys(wanted as object)
      .filter((key) => !(key in ((plan as never)[part] ?? {})))
      .map((key) => `${part}: ${key} is missing`),
  );

export const openIn = (plan: Plan): string[] =>
  Object.entries(plan).flatMap(([part, all]) =>
    Object.entries(all as Record<string, unknown>)
      .filter(([, value]) => JSON.stringify(value).includes('"?'))
      .map(([key]) => `${part}: ${key}`),
  );

export const wrongIn = (plan: Plan, design: Design): string[] => [
  ...Object.entries(plan.governors).flatMap(([scenario, answer]) => {
    const [rule] = design.from(
      `scenario|${scenario}`,
      'scenario_illustrates_rule',
    );
    const names = governorsOf(design, rule?.to ?? '').map(shortNameOf);
    return names.includes(answer)
      ? []
      : [`governors: ${scenario} takes one of ${names.join(', ')}`];
  }),
  ...Object.entries(plan.specs)
    .filter(
      ([rule, target]) =>
        !target.includes(',') &&
        governorsOf(design, `rule|${rule}`).some((each) =>
          design.isEventHandler(each),
        ),
    )
    .map(
      ([rule]) =>
        `specs: ${rule} is a rule of an event handler, which has no endpoint: end the class with ", application"`,
    ),
  ...notOneOf(plan, 'statics', ['static', 'instance']),
  ...notOneOf(plan, 'errors', ['OperationRefusedError', 'InvalidValueError']),
];

const notOneOf = (
  plan: Plan,
  part: 'statics' | 'errors',
  answers: readonly string[],
): string[] =>
  Object.entries(plan[part])
    .filter(([, answer]) => !answers.includes(answer))
    .map(([key]) => `${part}: ${key} takes one of ${answers.join(', ')}`);

const FACTORY = /^(New|Of|From|Create|Parse|Zero)(?![a-z])/;

const isMaker = (design: Design, { id }: Element): boolean =>
  ['aggregate', 'entity', 'value_object', 'dto'].includes(
    design.typeOf(design.blockOf(id) ?? '') ?? '',
  ) && design.from(id, 'has_output')[0]?.to === design.blockOf(id);

const hasRefusal = ({ steps }: Element): boolean =>
  (steps ?? []).some(isRefusal);

const needsRefusalType = ({ steps }: Element): boolean =>
  (steps ?? []).some((step) => isRefusal(step) && !isNotFound(step));

export const isNotFound = ({ text }: { text: string }): boolean =>
  /\bnot found\b/i.test(text);

export const isRefusal = ({
  kind,
  text,
}: {
  kind: string;
  text: string;
}): boolean =>
  kind === 'then' &&
  /(?<!\b(?:not|never) )\brefused\b|\bnot found\b/i.test(text);

export const isRefusalBlock = (design: Design, block: Element): boolean =>
  isBareValue(design, block) && !isUsedAsType(design, block);

export const touched = (design: Design, kind: string): Element[] => {
  const illustrated = design.relations
    .filter(({ from }) => design.elements.get(from)?.change !== 'unchanged')
    .filter(({ kind }) => kind.startsWith('scenario_illustrates_'))
    .map(({ to }) => to);
  return design
    .changed(kind, 'added', 'modified', 'unchanged')
    .filter(
      ({ id, change }) => change !== 'unchanged' || illustrated.includes(id),
    );
};

export const newScenariosOf = (
  design: Design,
  { id }: Element,
  change = 'added',
): Element[] =>
  ['scenario_illustrates_rule', 'scenario_illustrates_manual_process']
    .flatMap((kind) => design.to(id, kind))
    .map(({ from }) => design.elements.get(from)!)
    .filter((scenario) => scenario.change === change);

export const shortNameOf = (behavior: string): string =>
  pathOf(behavior)
    .split(/\.(?![^(]*\))/)
    .slice(-2)
    .join('.');

export const governorsOf = (design: Design, rule: string): string[] =>
  design.to(rule, 'behavior_governs_rule').map(({ from }) => from);

export const governorOf = (
  design: Design,
  rule: string,
): string | undefined => {
  const governors = governorsOf(design, rule);
  return (
    governors.find(
      (id) => design.typeOf(design.blockOf(id) ?? '') === 'application_service',
    ) ?? governors[0]
  );
};

export const isEnum = (design: Design, block: Element): boolean =>
  isBareValue(design, block) && isUsedAsType(design, block);

const useCasesOf = (design: Design): Element[] =>
  design
    .changed('behavior', 'added')
    .filter(
      ({ id }) =>
        design.typeOf(design.blockOf(id) ?? '') === 'application_service',
    )
    .filter(({ id }) =>
      design
        .from(id, 'has_input')
        .every(({ to }) => design.typeOf(to) !== 'event'),
    )
    .filter(
      ({ id }) =>
        design.to(id, 'behavior_invokes_behavior').length === 0 ||
        design.to(id, 'actor_invokes_behavior').length > 0,
    );

function entries<Value>(
  elements: readonly Element[],
  guess: (element: Element) => Value,
): Record<string, Value> {
  return Object.fromEntries(
    elements.map((element) => [pathOf(element.id), guess(element)]),
  );
}

function idGuess(design: Design, block: Element): string {
  const names = design.from(block.id, 'has_state').map(({ name }) => name!);
  return (
    names.find(
      (name) => name === 'Id' || name === `${identifierOf(block.name)}Id`,
    ) ?? '?'
  );
}

function errorGuess({ name, definition }: Element): string {
  const isValue =
    /NotValid|Invalid|Malformed/.test(name) ||
    /\b(missing|blank|empty|(longer|shorter|less|more) than \d+)\b/i.test(
      definition ?? '',
    );
  return isValue ? 'InvalidValueError' : 'OperationRefusedError';
}

function governorGuess(design: Design, { id, name, steps }: Element): string {
  const [rule] = design.from(id, 'scenario_illustrates_rule');
  const text = `${name} ${steps?.find(({ kind }) => kind === 'when')?.text}`;
  const governors = governorsOf(design, rule!.to);
  const alike = (each: string) =>
    design.elements
      .get(each)!
      .name.split(/\W+/)
      .filter((word) => new RegExp(`\\b${word.slice(0, 5)}`, 'i').test(text))
      .length;
  const best = Math.max(...governors.map(alike));
  const like = governors.filter((each) => alike(each) === best);
  return like.length === 1
    ? shortNameOf(like[0]!)
    : `? one of ${governors.map(shortNameOf).join(', ')}`;
}

function enumGuess({ definition }: Element): string[] | '?' {
  const list = /\bone of:?\s+([^.]+)/i.exec(definition ?? '')?.[1];
  const values =
    list
      ?.split(/,| or /)
      .map((each) => each.trim())
      .filter(Boolean) ?? [];
  return values.length > 1 && values.every((each) => /^[A-Z]\w*$/.test(each))
    ? values
    : '?';
}

function lacksStateChanges(
  design: Design,
  { id, type, change }: Element,
): boolean {
  if (type !== 'aggregate') return false;
  if (design.stateChangesOf(id).length > 0) return false;
  const changesState = (behavior: string) => {
    const [output] = design.from(behavior, 'has_output');
    return !output || output.to === `${id} StateChanged`;
  };
  return (
    change === 'added' ||
    design
      .from(id, 'exposes')
      .filter(({ to }) => design.elements.get(to)!.change === 'added')
      .some(({ to }) => changesState(to))
  );
}

function refusalGuess(design: Design, rule: Element): string {
  const texts = [
    rule.description,
    design.elements.get(governorOf(design, rule.id) ?? '')?.definition,
  ];
  const refusals = [...design.elements.values()].filter(
    (each) => each.type === 'value_object' && isRefusalBlock(design, each),
  );
  for (const text of texts) {
    const named = refusals.filter(({ name }) =>
      new RegExp(`\\b${name}\\b`).test(text ?? ''),
    );
    if (named.length === 1) return named[0]!.name;
  }
  return '?';
}

function specsGuess(design: Design, rule: Element): string {
  const own = classOf([rule, ...newScenariosOf(design, rule, 'unchanged')]);
  const neighbours = design
    .from(governorOf(design, rule.id) ?? '', 'behavior_governs_rule')
    .flatMap(({ to }) =>
      newScenariosOf(design, design.elements.get(to)!, 'unchanged'),
    );
  const tested = governorsOf(design, rule.id).map(shortNameOf);
  return own ?? classOf(neighbours) ?? `? for ${tested.join(', ')}`;
}

function classOf(scenarios: readonly Element[]): string | undefined {
  const files = new Set(
    scenarios
      .map(({ source }) => source?.path)
      .filter((path) => path !== undefined),
  );
  return files.size === 1
    ? [...files][0]!.split('/').at(-1)!.replace(/\.cs$/, '')
    : undefined;
}

const isBareValue = (design: Design, { id, type }: Element): boolean =>
  type === 'value_object' &&
  design.from(id, 'has_state').length === 0 &&
  design.from(id, 'exposes').length === 0;

const isUsedAsType = (design: Design, { id }: Element): boolean =>
  ['has_state', 'has_input', 'has_output', 'extends'].some(
    (kind) => design.to(id, kind).length > 0,
  );
