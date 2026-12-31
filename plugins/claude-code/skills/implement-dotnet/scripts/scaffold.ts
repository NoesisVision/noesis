import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { Blocks, refusalClass } from './blocks.ts';
import { camel } from './csharp.ts';
import {
  Design,
  type Element,
  kindOf,
  pathOf,
  readJson,
  type Relation,
  runScript,
} from './design.ts';
import { Files } from './files.ts';
import { Layout } from './layout.ts';
import {
  draftOf,
  missingIn,
  openIn,
  type Plan,
  PLAN_HELP,
  helpOn,
  wrongIn,
} from './plan.ts';
import { writeProjects } from './projects.ts';
import { Specs } from './specs.ts';
import { literally, moduleOf, type Parameter, Types } from './types.ts';
import { Wiring } from './wiring.ts';

export function scaffold(design: Design, plan: Plan): Files {
  const files = new Files();
  const layout = new Layout(design, files);
  writeProjects(design, layout, files);
  const types = new Types(design, layout, plan);
  const blocks = new Blocks(design, types, plan);
  for (const block of design.changed('building_block', 'added'))
    add(block, blocks, types, files);
  for (const block of design.elements.values())
    if (
      kindOf(block.id) === 'building_block' &&
      ['modified', 'unchanged'].includes(block.change)
    )
      extend(block, design, blocks, types, files);
  addRefusals(design, plan, layout, files);
  addStateChanges(design, types, blocks, files);
  remove(design, files);
  const wiring = new Wiring(design, types, plan, files);
  wiring.register();
  wiring.expose();
  for (const root of layout.roots) wiring.start(root);
  new Specs(design, types, plan, files).write();
  addInputs(design, types, blocks, files);
  addUnit(design, layout, files);
  dropEmptyRegistrations(files);
  listChanges(design, files);
  return files;
}

function add(block: Element, blocks: Blocks, types: Types, files: Files): void {
  if (block.id.endsWith(' Validator') || types.design.aggregateChangedBy(block))
    return;
  const file = types.layout.fileOf(block.id);
  const text = blocks.declarationOf(block);
  if (!files.exists(file))
    files.write(
      file,
      `namespace ${types.layout.placeOf(moduleOf(block.id)).namespace};\n\n${text}\n`,
    );
  else if (
    new RegExp(
      `\\b(class|record|struct|interface|enum) ${types.simpleNameOf(block.id)}\\b`,
    ).test(files.read(file))
  )
    return;
  else
    files.edit(
      file,
      (source) => (source.text = `${source.text.trimEnd()}\n\n${text}\n`),
    );
  files.edit(file, (source) => source.use(types.usingsOf(text)));
  const changes = blocks.stateChangesOf(block);
  if (!changes) return;
  const changesFile = file.replace(/\.cs$/, '.StateChanged.cs');
  files.write(
    changesFile,
    `namespace ${types.layout.placeOf(moduleOf(block.id)).namespace};\n\n${changes}\n`,
  );
  files.edit(changesFile, (source) => source.use(types.usingsOf(changes)));
}

function extend(
  block: Element,
  design: Design,
  blocks: Blocks,
  types: Types,
  files: Files,
): void {
  const file = types.layout.fileOf(block.id);
  if (!files.exists(file)) return;
  const name = types.simpleNameOf(block.id);
  const state = design
    .from(block.id, 'has_state')
    .filter(({ change }) => change === 'added');
  const behaviors = design
    .from(block.id, 'exposes')
    .map(({ to }) => design.elements.get(to)!)
    .filter(({ change }) => change === 'added');
  define(block, design, types, files);
  if (state.length + behaviors.length === 0) return;
  files.edit(file, (source) => {
    if (!source.has(name)) {
      files.byHand.push(
        `Extend ${pathOf(block.id)}: ${file} does not declare it.`,
      );
      return;
    }
    if (state.length > 0 && /\[Table\(/.test(source.text))
      files.byHand.push(
        `Store ${state.map((slot) => slot.name).join(', ')} of ${pathOf(block.id)}: the mapping of its rows both ways, every INSERT, UPDATE and SELECT of the table, the .sql file. A database that exists needs a migration: report it.`,
      );
    const isThere = ({ id }: Element) =>
      declares(source.text, types.signatureOf(id));
    for (const { id } of behaviors.filter(isThere))
      files.byHand.push(
        `${pathOf(id)} is already in ${file}, though the model does not show it: make it what the design says.`,
      );
    const members = behaviors
      .filter((behavior) => !isThere(behavior))
      .map((behavior) => blocks.methodOf(behavior, block));
    if (
      state.length > 0 &&
      new RegExp(`\\brecord(?: struct)? ${name}\\(`).test(source.text)
    )
      source.addParameters(
        name,
        types
          .state(block.id)
          .slice(-state.length)
          .map(({ name: slot, type }) => `${type} ${slot}`),
      );
    else if (state.length > 0)
      source.insertProperties(
        name,
        state.map((slot) => blocks.stateOf(block, slot)),
      );
    for (const member of members) source.append(name, member);
    source.use(
      types.usingsOf(
        [...members, ...state.map((slot) => blocks.stateOf(block, slot))].join(
          '\n',
        ),
      ),
    );
  });
}

function define(
  block: Element,
  design: Design,
  types: Types,
  files: Files,
): void {
  const file = types.layout.fileOf(block.id);
  const isRedefined = ({ change, changed, definition }: Element) =>
    change === 'modified' &&
    changed.includes('definition') &&
    Boolean(definition);
  if (isRedefined(block))
    files.edit(file, (source) =>
      source.define(
        new RegExp(
          `\\b(?:class|record|struct|interface|enum) ${types.simpleNameOf(block.id)}\\b`,
        ),
        block.definition!,
      ),
    );
  for (const { to } of design.from(block.id, 'exposes')) {
    const behavior = design.elements.get(to)!;
    if (isRedefined(behavior))
      files.edit(file, (source) =>
        source.define(types.declarationOf(to), behavior.definition!),
      );
  }
}

function addRefusals(
  design: Design,
  plan: Plan,
  layout: Layout,
  files: Files,
): void {
  for (const [rule, refusal] of Object.entries(plan.refusals)) {
    const [name, base] = refusal.split(':').map((part) => part.trim());
    if (!base) continue;
    const { dir, namespace } = layout.placeOf(
      rule.split('.').slice(0, -1).join('.'),
    );
    const file = `${dir}/${name}.cs`;
    if (files.exists(file)) continue;
    files.write(
      file,
      `namespace ${namespace};\n\n[Layer("Domain")]\n[ValueObject]\n${refusalClass(name!, base, `${design.elements.get(`rule|${rule}`)?.name}.`)}\n`,
    );
  }
}

function addStateChanges(
  design: Design,
  types: Types,
  blocks: Blocks,
  files: Files,
): void {
  for (const block of design
    .changed('building_block')
    .filter(
      ({ type, change }) => type === 'aggregate' && change === 'modified',
    )) {
    const cases = blocks.changesOf(block);
    const names = cases.map(({ name }) => name);
    const main = types.layout.fileOf(block.id);
    const file = main.replace(/\.cs$/, '.StateChanged.cs');
    if (cases.length === 0) continue;
    if (!files.exists(file)) {
      files.byHand.push(
        `Add the state changes ${names.join(', ')} to ${pathOf(block.id)}.`,
      );
      continue;
    }
    files.edit(file, (source) => {
      source.addParameters('StateChanged', names);
      for (const each of cases)
        source.append(types.nameOf(block.id), blocks.stateChange(each));
      source.use(
        types.usingsOf(cases.map(({ parameters }) => parameters).join('\n')),
      );
    });
    files.edit(main, (source) => {
      const arms = names
        .map(
          (name) =>
            `case ${name} ${camel(name)}: throw new NotImplementedException();\n            `,
        )
        .join('');
      source.text = source.text.replace(
        /(?=default: throw new DesignError\(\$"\{stateChange\})/,
        arms,
      );
    });
  }
}

function addInputs(
  design: Design,
  types: Types,
  blocks: Blocks,
  files: Files,
): void {
  for (const behavior of design.changed('behavior', 'added')) {
    const block = design.blockOf(behavior.id);
    const inputs = design.from(behavior.id, 'has_input');
    if (design.isEventHandler(behavior.id))
      listEvents(design, behavior, inputs, files);
    if (!block || !design.isUseCase(behavior.id)) continue;
    const { dir, namespace } = types.layout.placeOf(moduleOf(block));
    const file = `${dir}/${types.inputOf(behavior.id)}.cs`;
    if (inputs.length === 0 && files.exists(file))
      files.byHand.push(
        `Give "${behavior.name}" an input type of its own: ${file} is something else.`,
      );
    else if (inputs.length === 0)
      files.write(
        file,
        `namespace ${namespace};\n\n${blocks.inputFor(behavior)}\n`,
      );
    if (inputs.some(({ to }) => design.typeOf(to) === 'event'))
      listEvents(design, behavior, inputs, files);
  }
}

function listEvents(
  design: Design,
  { name }: Element,
  inputs: readonly Relation[],
  files: Files,
): void {
  const isEvent = ({ to }: Relation) => design.typeOf(to) === 'event';
  const others = inputs.filter((each) => !isEvent(each));
  if (others.length > 0)
    files.byHand.push(
      `"${name}" also takes ${others.map((each) => each.name).join(', ')}, which no event brings: give it to the class, as a Clock for the time.`,
    );
  files.byHand.push(
    `"${name}" reacts to ${inputs
      .filter(isEvent)
      .map(({ to }) => pathOf(to))
      .join(
        ', ',
      )}: find how the project delivers that event, and register the class for it. When nothing delivers it, report it.`,
  );
}

function dropEmptyRegistrations(files: Files): void {
  for (const path of files.created.filter((each) => each.endsWith('Module.cs')))
    files.edit(path, (source) => {
      for (const [method, name] of source.text.matchAll(
        /\n\n {4}private static IServiceCollection (\w+)\(this IServiceCollection services\) => services;/g,
      ))
        source.text = source.text
          .replace(method, '')
          .replace(new RegExp(`\\n\\s*\\.${name}\\(\\)`), '');
    });
}

function addUnit(design: Design, layout: Layout, files: Files): void {
  for (const root of layout.roots) {
    const { dir, namespace } = layout.placeOf(root);
    const isUsed = files.created
      .concat(files.changed)
      .some(
        (path) =>
          path.startsWith(`${dir}/`) &&
          /UseCase<.*\bUnit\b/.test(files.read(path)),
      );
    if (
      !isUsed ||
      files.find(dir, (path) => path.endsWith('/Unit.cs')).length > 0
    )
      continue;
    files.write(
      `${dir}/Unit.cs`,
      `namespace ${namespace};\n\n[Layer("Application")]\n[ValueObject]\ninternal readonly record struct Unit;\n`,
    );
  }
}

function remove(design: Design, files: Files): void {
  for (const { id, source } of design.changed('building_block', 'removed')) {
    const name = pathOf(id).split('.').at(-1)!;
    if (
      source &&
      files.exists(source.path) &&
      source.path.endsWith(`/${name}.cs`)
    )
      files.delete(source.path);
    else files.byHand.push(`Remove ${pathOf(id)}.`);
  }
}

function listParts(adapter: Element, design: Design, files: Files): void {
  const suffix = /[A-Z][a-z]+$/.exec(adapter.name)?.[0] ?? '';
  const sources = files.find(
    '.',
    (path) => /\.(cs|csproj|sql)$/.test(path) && existsSync(path),
  );
  const partsOf = ({ id, name }: Element): string[] => {
    const contracts = design
      .from(id, 'extends')
      .map(({ to }) => pathOf(to).split('.').slice(-2).join('.'));
    const names = new RegExp(
      `\\b(?:${[name, ...contracts].join('|').replaceAll('.', '\\.')})\\b`,
    );
    return sources.filter(
      (path) =>
        path.includes(`/${name}.`) ||
        (/Specs?\/(?!.*Behaviors)/.test(path) && names.test(files.read(path))),
    );
  };
  const [like] = [...design.elements.values()]
    .filter(
      (each) =>
        each.change !== 'added' && isSql(each) && each.name.endsWith(suffix),
    )
    .map((each) => ({ name: each.name, parts: partsOf(each) }))
    .sort((a, b) => b.parts.length - a.parts.length);
  files.byHand.push(
    like && like.parts.length > 1
      ? `Store what ${adapter.name} needs the way ${like.name} does. Its parts: ${like.parts.join(', ')}.`
      : `Store what ${adapter.name} needs: rows, table script, its place in the test database, a fake for the specs.`,
  );
}

const isSql = ({ type, name }: Element): boolean =>
  type === 'out_adapter' && name.startsWith('Sql');

function listChanges(design: Design, files: Files): void {
  for (const { id, type } of design.changed('building_block', 'added'))
    if (
      ['repository', 'gateway', 'provider', 'publisher'].includes(type!) &&
      design.to(id, 'extends').length === 0
    )
      files.byHand.push(
        `${pathOf(id)} has no adapter in the design: write and register one as the project does for its others, and report it.`,
      );
  for (const adapter of design.changed('building_block', 'added').filter(isSql))
    listParts(adapter, design, files);
  const removedBlocks = new Set(
    design.changed('building_block', 'removed').map(({ id }) => id),
  );
  for (const {
    kind,
    from,
    to,
    change,
    name,
    cardinality,
  } of design.relations) {
    const target = design.elements.get(from);
    if (
      !['has_state', 'has_input', 'has_output'].includes(kind) ||
      target?.change === 'added' ||
      target?.change === 'removed'
    )
      continue;
    if (change === 'removed' && !removedBlocks.has(from))
      files.byHand.push(
        `Remove ${kind} ${name ?? pathOf(to)} from ${pathOf(from)}.`,
      );
    if (change === 'modified' || (change === 'added' && kind !== 'has_state'))
      files.byHand.push(
        `${change === 'added' ? 'Add to' : 'Change in'} ${pathOf(from)}, and in every call: ${kind.replace('has_', '')} ${name ?? ''} of type ${pathOf(to)}${cardinality === '1' ? '' : ` ${cardinality}`}.`,
      );
  }
  for (const { id } of design.changed('behavior', 'removed')) {
    const owner = design.relations.find(
      ({ kind, to }) => kind === 'exposes' && to === id,
    )?.from;
    if (!removedBlocks.has(owner ?? ''))
      files.byHand.push(`Remove ${pathOf(id)} and its calls.`);
  }
  for (const kind of ['rule', 'scenario'])
    for (const { id, source } of design.changed(kind, 'removed'))
      files.byHand.push(`Remove the ${kind} "${pathOf(id)}"${at(source)}.`);
  for (const rule of design.changed('rule', 'modified'))
    files.byHand.push(
      `The rule "${pathOf(rule.id)}"${at(rule.source)} is now [${rule.kind}]: ${rule.description}`,
    );
  for (const scenario of design.changed('scenario', 'modified'))
    if (scenario.changed.includes('steps'))
      files.byHand.push(
        `Change the steps of "${pathOf(scenario.id)}"${at(scenario.source)} to:${stepsOf(scenario)}`,
      );
}

const declares = (
  text: string,
  { name, parameters }: { name: string; parameters: Parameter[] },
): boolean =>
  new RegExp(
    `[\\w>?\\]] ${name}\\(\\s*${parameters.map(({ type }) => `${literally(type)} \\w+`).join(',\\s*')}\\s*\\)`,
  ).test(text);

const stepsOf = ({ steps = [] }: Element): string =>
  steps.map(({ kind, text }) => `\n      ${kind} ${text}`).join('');

const at = (source: Element['source']): string =>
  source ? ` in ${source.path}:${source.startLine}` : '';

const changesOutsideNoesis = (): string[] =>
  spawnSync('git', ['status', '--porcelain', '--', '.', ':!.noesis'], {
    encoding: 'utf8',
  })
    .stdout.split('\n')
    .filter(Boolean);

if (import.meta.main)
  await runScript(
    'scaffold.ts <design.json> <model.json> <plan.json>',
    async ([designPath, modelPath, planPath]) => {
      if (!planPath) throw new Error('Three paths are needed.');
      const design = await Design.read(designPath!, modelPath!);
      if (!existsSync(planPath)) {
        await writeFile(
          planPath,
          `${JSON.stringify(draftOf(design), null, 2)}\n`,
        );
        console.log(`Wrote the plan ${planPath}.\n${PLAN_HELP}`);
        return 1;
      }
      const plan = (await readJson(planPath)) as unknown as Plan;
      const unanswered = [...missingIn(plan, design), ...openIn(plan)];
      const open = unanswered.length > 0 ? unanswered : wrongIn(plan, design);
      if (open.length > 0) {
        console.log(
          `The plan has open entries, or answers that do not fit:\n${open.map((entry) => `  ${entry}`).join('\n')}\n${helpOn(open)}`,
        );
        return 1;
      }
      const dirty = changesOutsideNoesis();
      if (dirty.length > 0)
        throw new Error(
          `Commit or discard what is not committed first:\n${dirty.join('\n')}`,
        );
      const files = scaffold(design, plan);
      const { created, changed, removed, byHand } = files;
      await files.save();
      const lists = {
        Created: created,
        Changed: changed,
        Removed: removed,
        'Do by hand': byHand,
      };
      for (const [title, items] of Object.entries(lists))
        if (items.length > 0)
          console.log(
            `${title}:\n${items.map((item) => `  ${item}`).join('\n')}`,
          );
      return 0;
    },
  );
