import { existsSync, globSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { identifierOf } from './csharp.ts';
import {
  Design,
  type Element,
  kindOf,
  pathOf,
  type Relation,
  readJson,
  runScript,
} from './design.ts';
import { literally } from './types.ts';

export interface Comparison {
  differences: string[];
  unseen: string[];
  extra: string[];
}

const NOT_SCANNED = new Set([
  'problem',
  'decision',
  'layer',
  'system',
  'deployable_unit',
]);
const SCANNED_FIELDS = ['type', 'definition', 'kind', 'steps'] as const;
const SLOTS = new Set(['has_state', 'has_input', 'has_output']);
const CODE_RELATIONS = new Set([
  ...SLOTS,
  'exposes',
  'extends',
  'behavior_invokes_behavior',
]);

export function compare(
  design: Design,
  scan: Design,
  specs: readonly string[] = [],
): Comparison {
  return new Comparing(design, scan, specs.map(plainSource)).run();
}

class Comparing {
  private readonly found: Comparison = {
    differences: [],
    unseen: [],
    extra: [],
  };
  private readonly scannedIds: ReadonlyMap<string, string>;

  constructor(
    private readonly design: Design,
    private readonly scan: Design,
    private readonly specs: readonly string[],
  ) {
    this.scannedIds = matched(design, scan);
  }

  run(): Comparison {
    for (const element of this.design.elements.values())
      if (!NOT_SCANNED.has(kindOf(element.id))) this.compareElement(element);
    for (const relation of this.design.relations)
      if (!NOT_SCANNED.has(kindOf(relation.from)))
        this.compareRelation(relation);
    for (const { id, change } of this.design.elements.values())
      if (kindOf(id) === 'behavior' && change !== 'removed')
        this.compareCallOrder(id);
    this.listExtra();
    return this.found;
  }

  private compareElement(element: Element): void {
    const { id, change } = element;
    const scanned = this.scan.elements.get(this.idOf(id) ?? '');
    if (change === 'removed') {
      if (scanned) this.differ(`still there: ${id}`);
      return;
    }
    if (!scanned && this.isWritten(element)) {
      this.found.unseen.push(
        `${id}: only the source of the specs has it; check that it runs the right behavior`,
      );
      return;
    }
    if (!scanned) {
      const reason = this.whyUnseen(id);
      if (reason) this.found.unseen.push(`${id}: ${reason}`);
      else this.differ(`missing: ${id}`);
      return;
    }
    for (const field of SCANNED_FIELDS) {
      if (element[field] === undefined || this.isLoose(field, id)) continue;
      if (field === 'steps') {
        const step = missingStep(element, scanned);
        if (step)
          this.differ(`different: ${id} has no step "${step}" in its place`);
      } else if ((scanned[field] ?? null) !== (element[field] ?? null))
        this.differ(
          `different: ${field} of ${id} is ${JSON.stringify(scanned[field] ?? null)}, designed ${JSON.stringify(element[field])}`,
        );
    }
  }

  private isWritten({ id, name, steps = [] }: Element): boolean {
    if (kindOf(id) === 'rule')
      return (
        this.specs.some(
          (spec) =>
            spec.includes(`"${name}"`) ||
            new RegExp(`\\b${identifierOf(name)}\\b`).test(spec),
        ) &&
        this.design
          .to(id, 'scenario_illustrates_rule')
          .some(({ from }) => this.isWritten(this.design.elements.get(from)!))
      );
    if (kindOf(id) !== 'scenario' || steps.length === 0) return false;
    const inOrder = new RegExp(
      [
        `\\b${identifierOf(name)}\\(`,
        ...steps.map(({ text }) => `"${patternOf(text)}"`),
      ].join('[^]*?'),
    );
    return this.specs.some((spec) =>
      spec
        .split(/\n\s*(?=\[(?:Fact|Theory)\b)/)
        .some((test) => inOrder.test(test)),
    );
  }

  private isLoose(field: string, id: string): boolean {
    return (
      field === 'definition' &&
      (!['building_block', 'behavior'].includes(kindOf(id)) ||
        this.design.typeOf(this.design.blockOf(id) ?? '') === 'out_adapter')
    );
  }

  private compareRelation(relation: Relation): void {
    const from = this.idOf(relation.from);
    const to = this.idOf(relation.to) ?? relation.to;
    const scanned = this.scannedLike(relation);
    if (relation.change === 'removed') {
      if (scanned?.to === to) this.differ(`still there: ${textOf(relation)}`);
      return;
    }
    if (!from || !this.isScanned(relation.to)) return;
    if (!scanned) {
      const reason = this.whyUnseenRelation(relation);
      if (reason) this.found.unseen.push(`${textOf(relation)}: ${reason}`);
      else if (reason === undefined)
        this.differ(`missing: ${textOf(relation)}`);
      return;
    }
    const isSame = scanned.to === to || this.refines(scanned.to, relation.to);
    const isLike = (field: 'cardinality' | 'position') =>
      !SLOTS.has(relation.kind) ||
      relation[field] === undefined ||
      scanned[field] === relation[field];
    if (!isSame || !isLike('cardinality') || !isLike('position'))
      this.differ(
        `different: ${textOf(relation)}, but the code has ${textOf(scanned)}`,
      );
  }

  private scannedLike({
    kind,
    from,
    to,
    name,
  }: Relation): Relation | undefined {
    const id = this.idOf(from);
    if (!id) return undefined;
    const like = this.scan.from(id, kind);
    if (name === undefined)
      return like.find((each) => each.to === (this.idOf(to) ?? to));
    const isInputOfUseCase = kind === 'has_input' && this.scan.isUseCase(id);
    return isInputOfUseCase ? like[0] : like.find((each) => each.name === name);
  }

  private whyUnseen(id: string): string | undefined {
    const rules =
      kindOf(id) === 'rule'
        ? [id]
        : this.design.from(id, 'scenario_illustrates_rule').map(({ to }) => to);
    const governors = rules.flatMap((rule) =>
      this.design.to(rule, 'behavior_governs_rule'),
    );
    if (
      governors.length > 0 &&
      governors.every(({ from }) => this.isStatic(from))
    )
      return 'a scan reads no rule of a static method';
    if (this.isPromised(id))
      return 'inherited from a base class of the adapter';
    return undefined;
  }

  private whyUnseenRelation({
    kind,
    from,
    to,
    name,
  }: Relation): string | undefined | null {
    const isOfAggregate = this.design.typeOf(from) === 'aggregate';
    if (kind === 'has_state' && name === 'Id' && isOfAggregate) return null;
    if (kind === 'extends' && to.endsWith(' StateChanged'))
      return 'a scan does not read the cases of a union';
    if (kind === 'actor_invokes_behavior')
      return 'a scan reads actors only from the steps of a process';
    if (kind === 'behavior_governs_rule') {
      const known = this.scan.to(this.idOf(to) ?? to, kind);
      if (known.length > 0)
        return this.isSpecified(from)
          ? null
          : 'a scan keeps one behavior of a rule';
    }
    if (kind === 'behavior_invokes_behavior' && this.callsThrough(from, to))
      return null;
    if (kind === 'behavior_invokes_behavior' && this.design.isUseCase(to))
      return 'a scan sees no call of a UseCase';
    return undefined;
  }

  private isSpecified(behavior: string): boolean {
    const name = identifierOf(this.design.elements.get(behavior)!.name);
    const field = new RegExp(`\\.For\\(\\s*\\w+Behaviors\\.${name}\\b`);
    return this.specs.some((spec) => field.test(spec));
  }

  private callsThrough(caller: string, callee: string): boolean {
    const kind = 'behavior_invokes_behavior';
    const [from, to] = [this.idOf(caller), this.idOf(callee)];
    return this.scan
      .from(from ?? '', kind)
      .filter(
        (call) => this.scan.blockOf(call.to) === this.scan.blockOf(from ?? ''),
      )
      .some((call) =>
        this.scan.from(call.to, kind).some((next) => next.to === to),
      );
  }

  private compareCallOrder(id: string): void {
    const calls = this.design.from(id, 'behavior_invokes_behavior');
    if (calls.every(({ change }) => change === 'unchanged')) return;
    const scanned = this.scan
      .from(this.idOf(id) ?? '', 'behavior_invokes_behavior')
      .map(({ to }) => to);
    const wanted = calls
      .map(({ to }) => this.idOf(to) ?? to)
      .filter((to) => scanned.includes(to));
    const actual = scanned.filter((to) => wanted.includes(to));
    if (wanted.join() !== actual.join())
      this.found.unseen.push(
        `${id} calls ${wanted.map(pathOf).join(', then ')}: a scan orders nested and interface calls its own way`,
      );
  }

  private listExtra(): void {
    const known = new Set(this.scannedIds.values());
    const isKnown = (id: string) =>
      known.has(id) || this.design.elements.has(id);
    for (const { id } of this.scan.elements.values())
      if (!isKnown(id) && !this.isHousePart(id)) this.found.extra.push(id);
    const designed = new Set(
      this.design.relations.map(({ kind, from, to }) =>
        [kind, plainId(from), plainId(to)].join(),
      ),
    );
    for (const relation of this.scan.relations) {
      const { kind, from, to } = relation;
      if (!CODE_RELATIONS.has(kind) || !isKnown(from)) continue;
      if (kind === 'has_state' && this.scan.typeOf(from) === 'out_adapter')
        continue;
      const isDesigned = designed.has(
        [kind, plainId(from), plainId(to)].join(),
      );
      if (isDesigned && !SLOTS.has(kind)) continue;
      if (!isKnown(to) && kindOf(to) !== 'primitive') continue;
      if (
        this.design.relations.some(
          (each) => this.scannedLike(each) === relation,
        )
      )
        continue;
      this.found.extra.push(textOf(relation));
    }
  }

  private isHousePart(id: string): boolean {
    const block = kindOf(id) === 'behavior' ? this.scan.blockOf(id) : id;
    if (!block) return false;
    const type = this.scan.typeOf(block);
    const name = pathOf(block).split('.').at(-1)!;
    const owner = block.slice(0, block.lastIndexOf(' '));
    const ownerType = name.includes(' ') ? this.scan.typeOf(owner) : undefined;
    const isRoot = pathOf(block).split('.').length === 2;
    const root = pathOf(block).split('.')[0]!;
    if (kindOf(id) === 'behavior' && type === 'aggregate')
      return /\.(?:RestoreFrom|Apply)(?:\(|$)/.test(id);
    if (kindOf(id) === 'behavior' && type === 'value_object')
      return /\.TryParse(?:\(|$)/.test(id);
    return (
      (isRoot &&
        name === 'Unit' &&
        this.scan.from(id, 'has_state').length === 0) ||
      (isRoot && name === `${root}Module` && type === 'technical_service') ||
      (type === 'in_adapter' && name.endsWith('Endpoints')) ||
      (ownerType === 'aggregate' && /^(?:event|dto)$/.test(type ?? '')) ||
      (/^(?:command|query)$/.test(ownerType ?? '') &&
        name.endsWith(' Validator')) ||
      ownerType === 'out_adapter' ||
      (type === 'out_adapter' &&
        this.scan
          .from(block, 'extends')
          .some(({ to }) => this.design.elements.has(to))) ||
      this.isInputNobodyDesigned(block) ||
      (type === 'dto' && this.isRowOfAdapter(block))
    );
  }

  private isInputNobodyDesigned(block: string): boolean {
    return this.scan
      .to(block, 'has_input')
      .some(
        ({ from }) =>
          this.design.isUseCase(from) &&
          this.design.from(from, 'has_input').length === 0,
      );
  }

  private isRowOfAdapter(block: string): boolean {
    return (
      pathOf(block).endsWith('Row') &&
      this.scan
        .from(block, 'has_state')
        .every(({ to }) => kindOf(to) === 'primitive' || to.endsWith('Row'))
    );
  }

  private isStatic(behavior: string): boolean {
    const source = this.scan.elements.get(this.idOf(behavior) ?? '')?.source;
    if (!source?.startLine || !source.endLine || !existsSync(source.path))
      return false;
    const head = readFileSync(source.path, 'utf8')
      .split('\n')
      .slice(source.startLine - 1, source.endLine)
      .filter((line) => !/^\s*(?:\[|")/.test(line))
      .join(' ');
    return / static .*?\(/.test(head) && !this.scan.isUseCase(behavior);
  }

  private isPromised(id: string): boolean {
    if (kindOf(id) !== 'behavior') return false;
    const { name } = this.design.elements.get(id)!;
    return this.design
      .from(this.design.blockOf(id) ?? '', 'extends')
      .flatMap(({ to }) => this.design.from(to, 'exposes'))
      .some(({ to }) => this.design.elements.get(to)!.name === name);
  }

  private isScanned(id: string): boolean {
    return !this.design.elements.has(id) || this.idOf(id) !== undefined;
  }

  private refines(scanned: string, designed: string): boolean {
    const state = this.scan.from(scanned, 'has_state');
    return (
      kindOf(designed) === 'primitive' &&
      state.length === 1 &&
      state[0]!.to === designed
    );
  }

  private idOf(id: string): string | undefined {
    return this.scannedIds.get(id);
  }

  private differ(difference: string): void {
    this.found.differences.push(difference);
  }
}

function missingStep(
  { steps = [] }: Element,
  scanned: Element,
): string | undefined {
  const rest = [...(scanned.steps ?? [])];
  return steps.find(({ kind, text }) => {
    const at = rest.findIndex(
      (step) => step.kind === kind && step.text === text,
    );
    if (at >= 0) rest.splice(0, at + 1);
    return at < 0;
  })?.text;
}

function matched(design: Design, scan: Design): Map<string, string> {
  const ids = new Map<string, string>();
  const scanned = Map.groupBy(scan.elements.keys(), plainId);
  const designed = Map.groupBy(design.elements.values(), ({ id }) =>
    plainId(id),
  );
  for (const [plain, elements] of designed) {
    const free = new Set(scanned.get(plain));
    const match = (id: string, scannedId: string | undefined) => {
      if (scannedId === undefined || !free.delete(scannedId)) return;
      ids.set(id, scannedId);
    };
    const kept = elements.filter(({ change }) => change !== 'removed');
    for (const { id } of kept) match(id, id);
    const open = kept.filter(({ id }) => !ids.has(id));
    if (open.length === 1 && free.size === 1) match(open[0]!.id, [...free][0]);
    for (const { id, change } of elements)
      if (change === 'removed')
        match(id, [id, plain].find((each) => free.has(each)) ?? [...free][0]);
  }
  return ids;
}

const plainSource = (source: string): string =>
  source
    .replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, '')
    .replace(/\$"/g, '"')
    .replace(/"\s*\+\s*"/g, '')
    .replaceAll('\\"', "'");

const patternOf = (text: string): string =>
  text
    .replaceAll('"', "'")
    .split(/<[^<>]+>/)
    .map(literally)
    .join('[^"]*');

const plainId = (id: string): string =>
  id.startsWith('behavior|') ? id.replace(/\(.*$/, '') : id;

const textOf = ({
  kind,
  from,
  to,
  name,
  cardinality,
  position,
}: Relation): string =>
  [from, kind, name, to, cardinality, position && `position ${position}`]
    .filter(Boolean)
    .join(' ');

async function main([
  designPath,
  baselinePath,
  scanPath,
]: string[]): Promise<number> {
  if (!designPath || !baselinePath || !scanPath)
    throw new Error('Three files are needed.');
  const { differences, unseen, extra } = compare(
    await Design.read(designPath, baselinePath),
    Design.ofModel(await readJson(scanPath)),
    globSync('**/*.cs', {
      exclude: (path) => /(^|\/)(bin|obj)$/.test(path),
    }).map((path) => readFileSync(path, 'utf8')),
  );
  const lists = {
    'Different from the design': differences,
    'Designed, but no scan can show it. Check in the code that it is there':
      unseen,
    'In the code, not in the design': extra,
  };
  const filled = Object.entries(lists).filter(([, items]) => items.length > 0);
  const verdict =
    differences.length === 0
      ? ['Everything a scan can show is as designed.']
      : [];
  const report = `${scanPath.replace(/\.json$/, '')}.compare.txt`;
  await writeFile(
    report,
    `${[
      ...filled.map(
        ([title, items]) =>
          `${title}:\n${items.map((each) => `  ${each}`).join('\n')}`,
      ),
      ...verdict,
    ].join('\n\n')}\n`,
  );
  console.log(
    [
      ...filled.map(([title, items]) => `${title}: ${items.length}`),
      ...verdict,
      ...(filled.length > 0 ? [`Read all of ${report}.`] : []),
    ].join('\n'),
  );
  return differences.length === 0 ? 0 : 1;
}

if (import.meta.main)
  await runScript(
    'compare.ts <design.json> <model-before.json> <model-after.json>, in the folder of the solution',
    main,
  );
