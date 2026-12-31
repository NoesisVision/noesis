import type { Design, Element } from './design.ts';

interface TestClass {
  name: string;
  paths: string[];
}

const TEST = /\[(?:Fact|Theory)\b/;
const CLASS = /^[ \t]*((?:\w+ )*)class (\w+)([^{;]*)/gm;
const TYPE =
  /\b(?:record struct|record class|record|struct|class|interface|enum|union) (\w+)/g;

export function testClassesIn(
  sources: ReadonlyMap<string, string>,
): TestClass[] {
  const classes = [...sources].flatMap(([path, text]) =>
    [...text.matchAll(CLASS)].map(([, modifiers, name, header]) => ({
      path,
      name: name!,
      isAbstract: /\b(?:abstract|static)\b/.test(modifiers!),
      base: /:\s*(\w+)/.exec(header!)?.[1],
      holdsTests: TEST.test(text),
    })),
  );
  const specs = classes.filter(
    ({ isAbstract, holdsTests }) => isAbstract && holdsTests,
  );
  return classes
    .filter(({ isAbstract }) => !isAbstract)
    .flatMap(({ name, path, base, holdsTests }) => {
      const inherited = specs.filter((spec) => spec.name === base);
      return holdsTests || inherited.length > 0
        ? [{ name, paths: [path, ...inherited.map((spec) => spec.path)] }]
        : [];
    });
}

export function testsReaching(
  changed: readonly string[],
  sources: ReadonlyMap<string, string>,
  design: Design,
): string[] {
  const reached = new Set([
    ...changed,
    ...specsReaching(new Set(changed), design),
    ...testsNaming(changed, sources),
  ]);
  return testClassesIn(sources)
    .filter(({ paths }) => paths.some((path) => reached.has(path)))
    .map(({ name }) => name);
}

function testsNaming(
  changed: readonly string[],
  sources: ReadonlyMap<string, string>,
): string[] {
  const names = changed
    .flatMap((path) => [...(sources.get(path) ?? '').matchAll(TYPE)])
    .map(([, name]) => name!);
  if (names.length === 0) return [];
  const named = new RegExp(`\\b(?:${[...new Set(names)].join('|')})\\b`);
  return [...sources]
    .filter(([, text]) => TEST.test(text) && named.test(text))
    .map(([path]) => path);
}

function specsReaching(changed: ReadonlySet<string>, design: Design): string[] {
  const isChanged = ({ source }: Element) =>
    source !== undefined && changed.has(source.path);
  const reached = new Set(
    ['building_block', 'behavior', 'rule']
      .flatMap((kind) => design.changed(kind, 'unchanged'))
      .filter(isChanged)
      .map(({ id }) => id),
  );
  for (const id of reached)
    for (const user of usersOf(id, design)) reached.add(user);
  return [...reached].flatMap((id) => {
    const path = id.startsWith('scenario|')
      ? design.elements.get(id)?.source?.path
      : undefined;
    return path === undefined ? [] : [path];
  });
}

function usersOf(id: string, design: Design): string[] {
  const users = (...kinds: string[]) =>
    kinds.flatMap((kind) => design.to(id, kind)).map(({ from }) => from);
  const used = (of: string, kind: string) =>
    design.from(of, kind).map(({ to }) => to);
  switch (id.slice(0, id.indexOf('|'))) {
    case 'building_block': {
      const behaviors = used(id, 'exposes');
      return [
        ...behaviors,
        ...used(id, 'extends'),
        ...(behaviors.length > 0
          ? []
          : users('has_state', 'has_input', 'has_output')),
      ];
    }
    case 'behavior': {
      const { name } = design.elements.get(id) ?? {};
      const declared = used(design.blockOf(id) ?? '', 'extends')
        .flatMap((base) => used(base, 'exposes'))
        .filter((each) => design.elements.get(each)?.name === name);
      return [
        ...users(
          'behavior_invokes_behavior',
          'manual_process_invokes_behavior',
        ),
        ...used(id, 'behavior_governs_rule'),
        ...declared,
      ];
    }
    case 'manual_process':
      return [
        ...used(id, 'process_governs_rule'),
        ...users('scenario_illustrates_manual_process'),
      ];
    case 'rule':
      return users('scenario_illustrates_rule');
    default:
      return [];
  }
}
