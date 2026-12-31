import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Design, readJson, runScript } from './design.ts';
import { testClassesIn, testsReaching } from './selection.ts';

export interface Run {
  status: number | null;
  output: string;
}

interface Step {
  name: string;
  run: () => string[];
}

const HOLES = /\bTODO\b|NotImplementedException|\bSkip\s*=\s*"/;
const PROBLEM =
  /^(.+?)\((\d+),\d+\): (error|warning) ?(\w*) ?: (.+?)(?: \[.*\])?$/;
const SHOWN = 40;

const STEPS: Record<string, (modelPath?: string) => Promise<Step[]>> = {
  code: async () => [
    { name: 'holes', run: holes },
    { name: 'build', run: build },
    { name: 'format', run: format },
    { name: 'analysis', run: analysis },
  ],
  tests: async (modelPath) => {
    if (!modelPath) throw new Error('The model scanned after the change?');
    const model = Design.ofModel(await readJson(modelPath));
    const sources = new Map(
      allFiles().map((path) => [path, readFileSync(path, 'utf8')]),
    );
    const selected = testsReaching(changedFiles(), sources, model);
    console.log(
      `${selected.length} of ${testClassesIn(sources).length} test classes reach the change.`,
    );
    return selected.length > 0
      ? testSteps(
          anyOf(
            named(
              '~',
              selected.map((name) => `.${name}`),
            ),
          ),
        )
      : [{ name: 'build', run: build }];
  },
  'all-tests': async () => testSteps(),
};

function testSteps(selected?: string): Step[] {
  const application = [
    'AtApplicationServiceLevel',
    ...applicationSpecs().map((name) => `.${name}`),
  ];
  const infrastructure = ['AtApiLevel', '.Sql'];
  let passed = 0;
  const tier = (name: string, filter: string): Step => ({
    name,
    run: () => {
      const run = tests(selected ? `${filter}&${selected}` : filter);
      passed += passedIn(run);
      return testProblems(run);
    },
  });
  const fast = [...application, ...infrastructure];
  return [
    { name: 'build', run: build },
    tier('domain tests', `(${named('!~', fast).join('&')})`),
    tier('application tests', anyOf(named('~', application))),
    tier('tests with infrastructure', anyOf(named('~', infrastructure))),
    {
      name: 'any tests',
      run: () => (passed > 0 ? [] : ['No test ran at all.']),
    },
  ];
}

const anyOf = (filters: string[]): string => `(${filters.join('|')})`;

const named = (operator: string, names: string[]): string[] =>
  names.map((name) => `FullyQualifiedName${operator}${name}`);

function holes(): string[] {
  const files = changedFiles().map((path) => ({
    path,
    text: readFileSync(path, 'utf8'),
  }));
  const found = files.flatMap(({ path, text }) =>
    addedLinesOf(path, text)
      .filter((line) => HOLES.test(line.text))
      .map((line) => ({
        mayStay: mayStayOpen(text),
        what: `${path}:${line.line} ${line.text.trim()}`,
      })),
  );
  for (const { what } of found.filter(({ mayStay }) => mayStay))
    console.log(`  left open, report it: ${what}`);
  const all = allFiles().map((path) => readFileSync(path, 'utf8'));
  return [
    ...found.filter(({ mayStay }) => !mayStay).map(({ what }) => what),
    ...files.flatMap(({ path, text }) =>
      neverRun(text, all).map(
        (name) => `${path}: ${name} never runs, nothing derives from it`,
      ),
    ),
  ];
}

export function neverRun(spec: string, all: readonly string[]): string[] {
  if (!/\[(?:Fact|Theory)\b/.test(spec)) return [];
  return [...spec.matchAll(/\babstract class (\w+)/g)]
    .map(([, name]) => name!)
    .filter((name) => {
      const derived = new RegExp(`\\bclass \\w+[^{;]*:\\s*${name}\\b`);
      return !all.some((text) => derived.test(text));
    });
}

function mayStayOpen(text: string): boolean {
  if (!text.includes('[OutAdapter]') || /\bclass Sql/.test(text)) return false;
  const [, bases = ''] =
    /\[OutAdapter\][\s\S]*?\bclass [^{;]*?:\s*([^{;]+)/.exec(text) ?? [];
  const contracts = [...bases.matchAll(/(\w+)\s*(?:<[^>]*>)?\s*(?:,|$)/g)];
  const repositories = allFiles()
    .map((path) => readFileSync(path, 'utf8'))
    .flatMap((each) => [
      ...each.matchAll(
        /\[Repository\](?:\s*\[(?:"(?:[^"\\]|\\.)*"|[^\]"])*\])*\s*[\w ]*interface (\w+)/g,
      ),
    ])
    .map(([, name]) => name);
  return (
    contracts.length > 0 &&
    contracts.every(([, name]) => !repositories.includes(name))
  );
}

const build = (): string[] => problemsOf(dotnet('build'), ['error']);

function format(): string[] {
  const files = changedFiles();
  if (files.length === 0) return [];
  const run = (kind: string, ...options: string[]) =>
    dotnet(
      'format',
      kind,
      ...solution(),
      '--no-restore',
      ...options,
      '--include',
      ...files,
    );
  const kinds = ['whitespace', 'style'];
  for (const kind of kinds) run(kind);
  return kinds.flatMap((kind) =>
    problemsOf(run(kind, '--verify-no-changes'), ['error', 'warning']),
  );
}

function analysis(): string[] {
  const changed = new Set(changedFiles().map((path) => resolve(path)));
  return problemsOf(
    dotnet('build', '--no-incremental'),
    ['error', 'warning'],
    (path, severity) => severity === 'error' || changed.has(resolve(path)),
  );
}

function applicationSpecs(): string[] {
  return allFiles()
    .map((path) => readFileSync(path, 'utf8'))
    .filter((text) => text.includes('AtApplicationServiceLevel>'))
    .flatMap((text) => [...text.matchAll(/\bsealed class (\w+)\(/g)])
    .map(([, name]) => name!)
    .filter((name) => !name.endsWith('AtApplicationServiceLevel'));
}

function tests(filter: string): Run {
  const run = dotnet(
    'test',
    '--no-build',
    '--filter',
    filter,
    '--logger',
    'console;verbosity=minimal',
  );
  const summaries = run.output.match(/(Passed|Failed)! .*/g) ?? ['no tests'];
  for (const summary of summaries) console.log(`  ${summary}`);
  return run;
}

export const passedIn = ({ output }: Run): number =>
  [...output.matchAll(/Passed:\s*(\d+)/g)].reduce(
    (sum, [, count]) => sum + Number(count),
    0,
  );

export function testProblems({ status, output }: Run): string[] {
  if (status === 0) return [];
  const failures = output
    .split('\n')
    .filter((line) => line.trim() && !/^\s+at /.test(line));
  return [
    ...failures,
    ...(/crashed|aborted/i.test(output)
      ? ['The run crashed: start the test executable in bin/ to see the stack.']
      : []),
    `dotnet test ended with ${status}.`,
  ];
}

export function problemsOf(
  { status, output }: Run,
  severities: readonly string[],
  isRelevant: (path: string, severity: string) => boolean = () => true,
): string[] {
  const lines = output.split('\n').map((line) => line.trim());
  const problems = [...new Set(lines)].flatMap((line) => {
    const [, path, row, severity, code, text] = PROBLEM.exec(line) ?? [];
    return path && severities.includes(severity!) && isRelevant(path, severity!)
      ? [`${path.replace(`${process.cwd()}/`, '')}:${row} ${code} ${text}`]
      : [];
  });
  if (problems.length > 0 || status === 0) return problems;
  return [
    ...output.trim().split('\n').slice(-SHOWN),
    `dotnet ended with ${status}.`,
  ];
}

const dotnet = (...args: string[]): Run =>
  command('dotnet', args, { DOTNET_CLI_UI_LANGUAGE: 'en' });

function command(
  name: string,
  args: string[],
  env: Record<string, string> = {},
): Run {
  const { status, stdout, stderr, error } = spawnSync(name, args, {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    env: { ...process.env, ...env },
  });
  if (error) throw error;
  return { status, output: `${stdout}${stderr}` };
}

function git(...args: string[]): string[] {
  const { status, output } = command('git', [
    '-c',
    'core.quotePath=false',
    ...args,
  ]);
  if (status !== 0) throw new Error(output.trim());
  return output.split('\n').filter(Boolean);
}

const NEW = ['ls-files', '--others', '--exclude-standard', '--', '*.cs'];

const changedFiles = (): string[] =>
  existing([
    ...git(
      'diff',
      '--name-only',
      '--relative',
      '--diff-filter=d',
      'HEAD',
      '--',
      '*.cs',
    ),
    ...git(...NEW),
  ]);

const allFiles = (): string[] =>
  existing([...git('ls-files', '--', '*.cs'), ...git(...NEW)]);

const existing = (paths: string[]): string[] =>
  [...new Set(paths)].filter((path) => existsSync(path)).sort();

function addedLinesOf(
  path: string,
  text: string,
): { line: number; text: string }[] {
  const before = command('git', ['show', `HEAD:./${path}`]);
  const known = new Set(before.status === 0 ? before.output.split('\n') : []);
  return text
    .split('\n')
    .map((each, index) => ({ line: index + 1, text: each }))
    .filter((each) => !known.has(each.text));
}

const solution = (): string[] =>
  readdirSync('.')
    .filter((name) => /\.slnx?$/.test(name))
    .slice(0, 1);

if (import.meta.main)
  await runScript(
    'check.ts code | tests <model.json> | all-tests, in the folder of the solution',
    async ([kind = '', modelPath]) => {
      const steps = await STEPS[kind]?.(modelPath);
      if (!steps) throw new Error(`No checks "${kind}".`);
      for (const { name, run } of steps) {
        console.log(`${name}:`);
        const problems = run();
        if (problems.length === 0) {
          console.log('  ok');
          continue;
        }
        const shown = problems.slice(0, SHOWN).map((each) => `  ${each}`);
        console.log(shown.join('\n'));
        if (problems.length > SHOWN)
          console.log(`  and ${problems.length - SHOWN} more`);
        return 1;
      }
      return 0;
    },
  );
