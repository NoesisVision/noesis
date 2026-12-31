import {
  Design,
  type Element,
  pathOf,
  type Relation,
  runScript,
} from './design.ts';
import { examplesOf } from './examples.ts';
import { touched } from './plan.ts';

const MARK = {
  added: '+',
  modified: '~',
  removed: '-',
  unchanged: ' ',
} as const;

export const briefOf = (design: Design): string => new Brief(design).run();

class Brief {
  private readonly told = new Set<string>();
  private readonly shortNames: ReadonlyMap<string, string>;

  constructor(private readonly design: Design) {
    this.shortNames = shortNamesOf(design);
  }

  run(): string {
    const text = [
      `# ${this.design.name}`,
      this.design.description
        .replace(/\]\(<?noesis:[^)>]*>?\)/g, ']')
        .replace(/\[([^\]]*)\]/g, '$1'),
      ...section(
        'Problems',
        this.design
          .changed('problem')
          .map(({ name, definition }) => `- ${name}: ${definition}`),
      ),
      ...section('Decisions', this.design.changed('decision').map(decision)),
      ...section(
        'Modules',
        this.design
          .changed('module', 'added', 'modified', 'removed')
          .flatMap((module) => [headed(module), ...diagramOf(module)]),
      ),
      ...section(
        'Actors',
        this.design
          .changed('actor')
          .map(({ name, definition }) => `- ${name}: ${definition ?? ''}`),
      ),
      ...section(
        'Blocks',
        touchedBlocks(this.design).map((block) => this.blockText(block)),
      ),
      ...section(
        'Rules of behaviors that stay as they are',
        touched(this.design, 'rule')
          .filter(({ id }) => !this.told.has(id))
          .flatMap((rule) => this.ruleText(rule)),
      ),
      ...section(
        'Processes',
        touched(this.design, 'manual_process').map((process) =>
          this.processText(process),
        ),
      ),
      ...section('Examples in the project', examplesOf(this.design)),
      ...section('Removed', [
        ...['rule', 'scenario', 'actor', 'manual_process']
          .flatMap((kind) => this.design.changed(kind, 'removed'))
          .map(({ id }) => `- ${pathOf(id)}`),
        ...this.design.relations
          .filter(
            ({ kind, change }) =>
              change === 'removed' && REMOVED_RELATIONS.has(kind),
          )
          .map(
            ({ kind, from, to }) =>
              `- ${pathOf(from)} ${kind.replaceAll('_', ' ')} ${pathOf(to)}`,
          ),
      ]),
    ].join('\n');
    return [text, ...section('Changed too', untold(this.design, text))].join(
      '\n',
    );
  }

  private blockText(block: Element): string {
    if (block.change === 'removed')
      return `${headed(block)} (${block.source?.path})`;
    const bases = this.design
      .from(block.id, 'extends')
      .map(({ to }) => this.nameOf(to));
    if (
      block.type === 'out_adapter' &&
      block.change === 'added' &&
      bases.length > 0
    )
      return [
        `${headed(block)} implements ${bases.join(', ')}`,
        ...this.stateText(block),
        '',
      ].join('\n');
    const behaviors = this.design
      .from(block.id, 'exposes')
      .map(({ to }) => this.design.elements.get(to)!)
      .filter((behavior) => isTouched(this.design, behavior));
    const removed = this.design
      .changed('behavior', 'removed')
      .filter(({ id }) => id.startsWith(`behavior|${pathOf(block.id)}.`));
    return [
      `${headed(block)}${bases.length > 0 ? ` extends ${bases.join(', ')}` : ''}${block.source ? ` (${block.source.path})` : ''}`,
      ...this.stateText(block),
      ...diagramOf(block),
      ...behaviors.map((behavior) => this.behaviorText(behavior)),
      ...removed.map(({ name }) => `  - ${name}`),
      '',
    ].join('\n');
  }

  private stateText({ id }: Element): string[] {
    return relationsOf(this.design, id, 'has_state').map(
      (slot) => `    ${MARK[slot.change]} ${this.slotText(slot)}`,
    );
  }

  private behaviorText(behavior: Element): string {
    const inputs = this.design
      .from(behavior.id, 'has_input')
      .map((slot) => this.slotText(slot))
      .join(', ');
    const output =
      this.design
        .from(behavior.id, 'has_output')
        .map((slot) => this.slotText(slot))[0]
        ?.replace('result: ', '') ?? 'nothing';
    const calls = relationsOf(
      this.design,
      behavior.id,
      'behavior_invokes_behavior',
    )
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map(
        ({ to, change }) =>
          `${change === 'removed' ? 'no longer ' : ''}${this.nameOf(to)}`,
      );
    const actors = this.design
      .to(behavior.id, 'actor_invokes_behavior')
      .map(({ from }) => pathOf(from));
    return [
      `  ${MARK[behavior.change]} ${behavior.name}(${inputs}): ${output}${behavior.definition ? `. ${behavior.definition}` : ''}`,
      ...(actors.length > 0 ? [`      actors: ${actors.join(', ')}`] : []),
      ...(calls.length > 0 ? [`      calls: ${calls.join('; ')}`] : []),
      ...this.design
        .from(behavior.id, 'behavior_governs_rule')
        .flatMap(({ to }) => this.ruleText(this.design.elements.get(to)!)),
      ...diagramOf(behavior),
    ].join('\n');
  }

  private ruleText(rule: Element): string[] {
    const scenarios = this.design
      .to(rule.id, 'scenario_illustrates_rule')
      .map(({ from }) => this.design.elements.get(from)!);
    if (
      rule.change === 'unchanged' &&
      scenarios.every(({ change }) => change === 'unchanged')
    )
      return [];
    if (this.told.has(rule.id)) return [`      rule ${rule.name}: as above`];
    this.told.add(rule.id);
    return [
      `      ${MARK[rule.change]} rule [${rule.kind}] ${rule.name}: ${rule.description ?? ''}${rule.rationale ? ` Because: ${rule.rationale}` : ''}`,
      ...scenarios
        .filter(({ change }) => change !== 'unchanged')
        .map(scenarioText),
    ];
  }

  private processText(process: Element): string {
    return [
      `${MARK[process.change]} ${process.name}: ${process.definition ?? ''}`,
      `  runs: ${this.design
        .from(process.id, 'manual_process_invokes_behavior')
        .map(({ to }) => this.nameOf(to))
        .join('; ')}`,
      ...diagramOf(process),
      ...this.design
        .from(process.id, 'process_governs_rule')
        .flatMap(({ to }) => this.ruleText(this.design.elements.get(to)!)),
      ...this.design
        .to(process.id, 'scenario_illustrates_manual_process')
        .map(({ from }) => this.design.elements.get(from)!)
        .filter(({ change }) => change !== 'unchanged')
        .map(scenarioText),
    ].join('\n');
  }

  private slotText({ name, to, cardinality }: Relation): string {
    return `${name}: ${this.nameOf(to)}${cardinality === '1' ? '' : cardinality}`;
  }

  private nameOf(id: string): string {
    return this.shortNames.get(id) ?? pathOf(id);
  }
}

const REMOVED_RELATIONS = new Set([
  'extends',
  'actor_invokes_behavior',
  'manual_process_invokes_behavior',
  'behavior_governs_rule',
]);

const TOLD_FIELDS = [
  'definition',
  'description',
  'rationale',
  'diagram',
] as const;

function untold(design: Design, text: string): string[] {
  const isTold = (value: string) =>
    value.split('\n').every((line) => text.includes(line));
  return [...design.elements.values()]
    .filter(({ change }) => change !== 'unchanged')
    .flatMap((element) => {
      const { id, name, change, changed, steps } = element;
      const values = TOLD_FIELDS.filter((field) => changed.includes(field)).map(
        (field) => element[field] ?? '',
      );
      return [
        name,
        ...values,
        ...(changed.includes('steps') ? (steps ?? []) : []).map(
          (step) => step.text,
        ),
      ]
        .filter((value) => !isTold(value))
        .map((value) => `${MARK[change]} ${id}: ${value}`);
    });
}

function shortNamesOf(design: Design): Map<string, string> {
  const ids = [...design.elements.keys()].filter((id) =>
    /^(building_block|behavior)\|/.test(id),
  );
  const last = (id: string) =>
    pathOf(id)
      .replace(/\(.*$/, '')
      .split('.')
      .slice(id.startsWith('behavior|') ? -2 : -1)
      .join('.');
  const counts = new Map<string, number>();
  for (const id of ids)
    if (!/\(/.test(id) || !counts.has(last(id)))
      counts.set(last(id), (counts.get(last(id)) ?? 0) + 1);
  return new Map(
    ids.map((id) => [id, counts.get(last(id)) === 1 ? last(id) : pathOf(id)]),
  );
}

const section = (title: string, lines: string[]): string[] =>
  lines.length === 0 ? [] : [`\n## ${title}\n`, ...lines];

const headed = ({ id, change, type, definition }: Element): string =>
  `${MARK[change]} ${type ?? 'module'} ${pathOf(id)}${definition ? `: ${definition}` : ''}`;

function decision(element: Element): string {
  const { choice, circumstances } = element as unknown as {
    choice?: { option: string; rationale: string };
    circumstances?: string;
  };
  return `- ${element.name}: ${choice?.option} (${choice?.rationale}) ${circumstances ?? ''}`;
}

function touchedBlocks(design: Design): Element[] {
  const touched = new Set(
    design
      .changed('building_block', 'added', 'modified', 'removed')
      .map(({ id }) => id),
  );
  for (const { id } of design.changed(
    'behavior',
    'added',
    'modified',
    'removed',
  )) {
    const block = design.blockOf(id);
    if (block !== undefined) touched.add(block);
  }
  for (const { from, change } of design.relations)
    if (change !== 'unchanged' && from.startsWith('building_block|'))
      touched.add(from);
  return [...touched]
    .map((id) => design.elements.get(id)!)
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

const isTouched = (design: Design, { id, change }: Element): boolean =>
  change !== 'unchanged' ||
  design.relations.some(
    (relation) => relation.from === id && relation.change !== 'unchanged',
  );

const relationsOf = (design: Design, from: string, kind: string): Relation[] =>
  design.relations.filter(
    (relation) => relation.kind === kind && relation.from === from,
  );

const scenarioText = ({ name, change, steps, description }: Element): string =>
  `          ${MARK[change]} scenario ${name}${description ? ` (${description})` : ''}: ${(steps ?? []).map(({ kind, text }) => `${kind} ${text}`).join('; ')}`;

const indented = (text: string): string[] =>
  text.split('\n').map((line) => `      | ${line}`);

const diagramOf = ({ diagram, changed }: Element): string[] =>
  diagram && changed.includes('diagram') ? indented(diagram) : [];

if (import.meta.main)
  await runScript(
    'brief.ts <design.json> <model.json>',
    async ([designPath, modelPath]) => {
      if (!designPath || !modelPath) throw new Error('Two files are needed.');
      console.log(briefOf(await Design.read(designPath, modelPath)));
      return 0;
    },
  );
