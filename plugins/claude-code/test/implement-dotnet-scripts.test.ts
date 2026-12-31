import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { briefOf } from '../skills/implement-dotnet/scripts/brief';
import {
  neverRun,
  passedIn,
  problemsOf,
  testProblems,
} from '../skills/implement-dotnet/scripts/check';
import { compare } from '../skills/implement-dotnet/scripts/compare';
import {
  camel,
  identifierOf,
  SourceFile,
  wrapped,
} from '../skills/implement-dotnet/scripts/csharp';
import { Design } from '../skills/implement-dotnet/scripts/design';
import { Files } from '../skills/implement-dotnet/scripts/files';
import { Layout } from '../skills/implement-dotnet/scripts/layout';
import {
  draftOf,
  openIn,
  wrongIn,
} from '../skills/implement-dotnet/scripts/plan';
import {
  testClassesIn,
  testsReaching,
} from '../skills/implement-dotnet/scripts/selection';
import { docsIn } from '../skills/implement-dotnet/scripts/toolkits';
import { Types } from '../skills/implement-dotnet/scripts/types';

const BOOK = 'building_block|Library.Books.Book';
const LOAN = 'building_block|Library.Loans.Loan';
const LOANS = 'building_block|Library.Loans.Loan Repository';
const REFUSAL = 'building_block|Library.Loans.LoanOverdue';
const SERVICE = 'building_block|Library.Loans.LoansService';
const COMMAND = 'building_block|Library.Loans.ExtendLoan';
const EXTEND = 'behavior|Library.Loans.Loan.Extend';
const GET = 'behavior|Library.Loans.Loan Repository.GetBy';
const USE_CASE = 'behavior|Library.Loans.LoansService.Extend loan';
const RULE = 'rule|Library.Loans.Overdue loan is not extended';
const REFUSED = `scenario|${RULE.split('|')[1]}.Loan after its day`;

const value = (content: unknown) => ({ value: content });

const slot = (
  kind: string,
  from: string,
  to: string,
  name: string,
  position = 1,
) => ({ kind, from, to, name, cardinality: '1', position });

const MODEL = {
  id: '1',
  modules: [{ id: 'module|Library.Books', name: 'Books' }],
  buildingBlocks: [
    {
      id: BOOK,
      name: 'Book',
      type: 'value_object',
      source: { path: 'Library/Library/Books/Book.cs', startLine: 3 },
    },
  ],
  relations: [
    { kind: 'module_contains_block', from: 'module|Library.Books', to: BOOK },
    slot('has_state', BOOK, 'primitive|string', 'Title'),
  ],
};

const block = (id: string, type: string, definition: string) => ({
  id,
  type: value(type),
  definition: value(definition),
});

const DESIGN = {
  name: 'Extending loans',
  description: 'A reader keeps a book longer.',
  modules: { added: [{ id: 'module|Library.Loans', name: value('Loans') }] },
  buildingBlocks: {
    added: [
      block(LOAN, 'aggregate', 'A book lent to a reader.'),
      block(LOANS, 'repository', 'Keeps the loans.'),
      block(REFUSAL, 'value_object', 'The loan is past its day.'),
      block(SERVICE, 'application_service', 'What readers do with loans.'),
      block(COMMAND, 'command', 'A request to extend a loan.'),
    ],
  },
  behaviors: {
    added: [
      {
        id: EXTEND,
        definition: value(
          'Moves the last day. A loan after its last day is refused as LoanOverdue.',
        ),
      },
      { id: GET, definition: value('Gives the loan of the book.') },
      { id: USE_CASE, definition: value('A reader extends a loan.') },
    ],
  },
  rules: {
    added: [
      {
        id: RULE,
        kind: value('state_change'),
        description: value('A loan after its last day is not extended.'),
      },
    ],
  },
  scenarios: {
    added: [
      {
        id: REFUSED,
        steps: value([
          { kind: 'given', text: 'a loan until 1 May' },
          { kind: 'when', text: 'the reader extends it on 2 May' },
          { kind: 'then', text: 'the extension is refused' },
        ]),
      },
    ],
  },
  relations: {
    added: [
      ...[LOAN, LOANS, REFUSAL, SERVICE, COMMAND].map((to) => ({
        kind: 'module_contains_block',
        from: 'module|Library.Loans',
        to,
      })),
      { kind: 'exposes', from: LOAN, to: EXTEND },
      { kind: 'exposes', from: LOANS, to: GET },
      { kind: 'exposes', from: SERVICE, to: USE_CASE },
      slot('has_state', LOAN, BOOK, 'Book', 1),
      slot('has_state', LOAN, 'primitive|date', 'LastDay', 2),
      slot('has_state', COMMAND, BOOK, 'Book'),
      slot('has_input', EXTEND, 'primitive|date', 'today'),
      slot('has_input', GET, BOOK, 'book'),
      { ...slot('has_output', GET, LOAN, 'loan'), name: undefined },
      slot('has_input', USE_CASE, COMMAND, 'command'),
      { kind: 'behavior_invokes_behavior', from: USE_CASE, to: GET, order: 1 },
      {
        kind: 'behavior_invokes_behavior',
        from: USE_CASE,
        to: EXTEND,
        order: 2,
      },
      { kind: 'behavior_governs_rule', from: EXTEND, to: RULE },
      { kind: 'scenario_illustrates_rule', from: REFUSED, to: RULE },
    ],
  },
};

const SOLUTION: Record<string, string> = {
  'Library/Library/Library.csproj':
    '<Project Sdk="Microsoft.NET.Sdk">\n\n</Project>\n',
  'Library/Library/Books/Book.cs':
    'namespace Acme.Library.Books;\n\n[ValueObject]\ninternal readonly record struct Book(string Title);\n',
  'Library/Library/LibraryModule.cs':
    'namespace Acme.Library;\n\npublic static class LibraryModule\n{\n    public static IServiceCollection AddLibrary(this IServiceCollection services) => services\n        .AddBehaviorsOf(typeof(LibraryModule));\n}\n',
  'Library/Library/GlobalUsings.cs': 'global using System;\n',
  'Library/Library.Specs/Library.Specs.csproj':
    '<Project Sdk="Microsoft.NET.Sdk" />\n',
  'Library/Library.Specs/GlobalUsings.cs': 'global using System;\n',
  'Acme.slnx': '<Solution>\n</Solution>\n',
};

const RETURN = 'building_block|Returns.Return';
const RETURNS = 'building_block|Returns.ReturnRepository';
const DESK = 'building_block|Returns.ReturnDesk';
const TAKE = 'behavior|Returns.ReturnRepository.GetBy';
const CLOSE = 'behavior|Returns.ReturnDesk.Close day';
const TAKEN = 'building_block|Returns.Return Taken';
const LOST = 'building_block|Returns.BookLost';
const FOUND = 'building_block|Returns.BookFound';
const HANDLER = 'building_block|Returns.LostBooksHandler';
const LOSE = 'behavior|Returns.LostBooksHandler.Record loss';
const FIND = 'behavior|Returns.LostBooksHandler.Record find';

const NEW_MODULE = {
  name: 'Returning books',
  description: 'The desk takes books back.',
  modules: { added: [{ id: 'module|Returns', name: value('Returns') }] },
  buildingBlocks: {
    added: [
      block(RETURN, 'aggregate', 'A book given back.'),
      block(RETURNS, 'repository', 'Keeps the returns.'),
      block(DESK, 'application_service', 'What the desk does.'),
      block(TAKEN, 'event', 'The desk took the book.'),
      block(LOST, 'event', 'A book is lost.'),
      block(FOUND, 'event', 'A lost book is found.'),
      block(HANDLER, 'application_service', 'Follows lost books.'),
    ],
  },
  behaviors: {
    added: [
      { id: TAKE, definition: value('Gives the return of the book.') },
      { id: CLOSE, definition: value('Closes the day.') },
      { id: LOSE, definition: value('Records a lost book.') },
      { id: FIND, definition: value('Records a found book.') },
    ],
  },
  relations: {
    added: [
      { kind: 'exposes', from: RETURNS, to: TAKE },
      { kind: 'exposes', from: DESK, to: CLOSE },
      { kind: 'exposes', from: HANDLER, to: LOSE },
      { kind: 'exposes', from: HANDLER, to: FIND },
      slot('has_input', LOSE, LOST, 'domainEvent'),
      slot('has_input', FIND, FOUND, 'domainEvent'),
      slot('has_state', RETURN, BOOK, 'Book'),
      slot('has_input', TAKE, BOOK, 'book'),
      { ...slot('has_output', TAKE, RETURN, 'return'), name: undefined },
      { kind: 'behavior_invokes_behavior', from: CLOSE, to: TAKE, order: 1 },
    ],
  },
};

const INPUTS = ['design.json', 'model.json', 'plan.json'];

const design = Design.over(MODEL, DESIGN);

const scaffoldScript = fileURLToPath(
  new URL('../skills/implement-dotnet/scripts/scaffold.ts', import.meta.url),
);
const compareScript = fileURLToPath(
  new URL('../skills/implement-dotnet/scripts/compare.ts', import.meta.url),
);

let dir: string;

const runScript = (script: string, ...paths: string[]) =>
  spawnSync('bun', [script, ...paths], {
    cwd: dir,
    encoding: 'utf8',
  });

const scaffold = (...paths: string[]) =>
  runScript(scaffoldScript, ...(paths.length > 0 ? paths : INPUTS));

const generated = (path: string) => readFile(join(dir, path), 'utf8');

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'implement-dotnet-'));
  const files = {
    ...SOLUTION,
    'model.json': JSON.stringify(MODEL),
    'design.json': JSON.stringify(DESIGN),
  };
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
});

afterAll(() => rm(dir, { recursive: true, force: true }));

test('the brief tells every designed text once', () => {
  const brief = briefOf(design);
  for (const text of [
    'A reader keeps a book longer.',
    'Moves the last day.',
    'A loan after its last day is not extended.',
    'the reader extends it on 2 May',
  ])
    expect(brief.split(text)).toHaveLength(2);
});

describe('the examples in the brief', () => {
  const shelf = 'building_block|Library.Shelves.Shelf';
  const reader = 'building_block|Library.Loans.Reader';
  const move = 'behavior|Library.Shelves.Shelf.Move';
  const join = 'behavior|Library.Loans.Reader.Join';
  const aggregate = (id: string, path: string) => ({
    id,
    type: 'aggregate',
    source: { path },
  });
  const model = {
    buildingBlocks: [
      aggregate(shelf, 'Shelf.cs'),
      aggregate(reader, 'Reader.Factory.cs'),
    ],
    behaviors: [
      { id: move, name: 'Move', source: { path: 'Shelf.cs' } },
      { id: join, name: 'Join', source: { path: 'Reader.cs' } },
    ],
    relations: [
      { kind: 'exposes', from: shelf, to: move },
      { kind: 'exposes', from: reader, to: join },
    ],
  };

  test('are the nearest of each kind, in the file with their behaviors', () => {
    const brief = briefOf(Design.over(model, DESIGN));
    expect(brief).toContain('- aggregate: Reader.cs');
    expect(brief).toContain('- repository: none');
    expect(brief).not.toContain('- command:');
  });
});

describe('the plan', () => {
  test('guesses what the design hints at and leaves the rest open', () => {
    const plan = draftOf(design);
    expect(plan.errors).toEqual({
      'Library.Loans.LoanOverdue': 'OperationRefusedError',
    });
    expect(Object.values(plan.refusals)).toEqual(['LoanOverdue']);
    expect(openIn(plan)).toEqual([
      'ids: Library.Loans.Loan',
      'stateChanges: Library.Loans.Loan',
      'routes: Library.Loans.LoansService.Extend loan',
      'specs: Library.Loans.Overdue loan is not extended',
    ]);
  });
});

describe('an answer in the plan', () => {
  test('is refused when the design has no such behavior', () => {
    const shared = structuredClone(DESIGN);
    shared.relations.added.push({
      kind: 'behavior_governs_rule',
      from: USE_CASE,
      to: RULE,
    });
    const both = Design.over(MODEL, shared);
    const plan = draftOf(both);
    const [scenario] = Object.keys(plan.governors) as [string];
    const answered = (answer: string) =>
      wrongIn({ ...plan, governors: { [scenario]: answer } }, both);
    expect(answered('Loan.Extend')).toEqual([]);
    expect(answered('Extend')).toEqual([
      expect.stringContaining('takes one of'),
    ]);
  });
});

describe('the scaffold', () => {
  test('writes a plan first, then refuses to go on while it is open', async () => {
    expect(scaffold().stdout).toContain('Wrote the plan plan.json');
    expect(scaffold()).toMatchObject({
      status: 1,
      stdout: expect.stringContaining('The plan has open entries'),
    });
  });

  test('writes types, signatures and specs with holes for the bodies', async () => {
    const plan = {
      ...draftOf(design),
      ids: { 'Library.Loans.Loan': 'Book' },
      stateChanges: { 'Library.Loans.Loan': { Extended: 'LocalDate LastDay' } },
      routes: { 'Library.Loans.LoansService.Extend loan': 'none' },
      specs: { 'Library.Loans.Overdue loan is not extended': 'LoanExtending' },
    };
    await writeFile(join(dir, 'plan.json'), JSON.stringify(plan));
    const { stderr, status } = scaffold();
    expect({ stderr, status }).toEqual({ stderr: '', status: 0 });

    const loan = await generated('Library/Library/Loans/Loan.cs');
    expect(loan).toContain('namespace Acme.Library.Loans;');
    expect(loan).toContain('using Acme.Library.Books;');
    expect(loan).toContain('RootEntity<Book, Loan.StateChanged>');
    expect(loan).toContain('private LocalDate LastDay { get; set; }');
    expect(loan).toMatch(
      /Extend\(LocalDate today\) => throw new NotImplementedException\(\);/,
    );
    expect(
      await generated('Library/Library/Loans/Loan.StateChanged.cs'),
    ).toContain('public sealed record Extended(LocalDate LastDay);');
    expect(await generated('Library/Library/Loans/LoanOverdue.cs')).toContain(
      'LoanOverdue() : OperationRefusedError("The loan is past its day.", code: "loan-overdue")',
    );
    expect(await generated('Library/Library/Loans/LoansService.cs')).toMatch(
      /UseCase<ExtendLoan, Unit> ExtendLoan\(Loan\.Repository loans, Clock clock\)/,
    );
    const spec = await generated(
      'Library/Library.Specs/Loans/LoanExtending.cs',
    );
    expect(spec).toContain('.Given("a loan until 1 May", TODO)');
    expect(spec).toContain(
      '.ThenThrows<LoanOverdue>("the extension is refused")',
    );
  });
});

test('a new root module gets its projects, and use cases their input', async () => {
  await writeFile(join(dir, 'returns.json'), JSON.stringify(NEW_MODULE));
  const plan = {
    ...draftOf(Design.over(MODEL, NEW_MODULE)),
    ids: { 'Returns.Return': 'Book' },
    routes: { 'Returns.ReturnDesk.Close day': 'none' },
  };
  await writeFile(join(dir, 'returns-plan.json'), JSON.stringify(plan));
  const { stdout, stderr } = scaffold(
    'returns.json',
    'model.json',
    'returns-plan.json',
  );
  expect(stderr).toBe('');
  expect(stdout).toContain('ReturnRepository has no adapter in the design');
  expect(await generated('Acme.slnx')).toContain(
    'Path="Returns/Returns/Returns.csproj"',
  );
  expect(await generated('Returns/Returns/CloseDay.cs')).toContain(
    'record CloseDay : Command;',
  );
  expect(await generated('Returns/Returns/ReturnDesk.cs')).toContain(
    'UseCase<CloseDay, Unit> CloseDay(ReturnRepository returns)',
  );
  expect(await generated('Returns/Returns/Return.cs')).toContain(
    'var @return = new Return(id);',
  );
  expect(await generated('Returns/Returns/Return.StateChanged.cs')).toContain(
    'union StateChanged(Taken)',
  );
  const handler = await generated('Returns/Returns/LostBooksHandler.cs');
  expect(handler).toContain('BookLost bookLost => Handle(bookLost),');
  expect(handler).toContain('public Task Handle(BookFound domainEvent)');
  expect(await generated('Returns/Returns/ReturnsModule.cs')).not.toContain(
    'AddDomainServices',
  );
  expect(stdout).toContain('"Record loss" reacts to Returns.BookLost');
  expect(await generated('Returns/Returns/Returns.csproj')).toContain(
    '<ProjectReference Include="..\\..\\Library\\Library\\Library.csproj" />',
  );
  expect(await generated('Library/Library/Library.csproj')).toContain(
    '<InternalsVisibleTo Include="Returns" />',
  );
});

describe('the comparison', () => {
  const scanOf = (change: (scan: typeof DESIGN) => void) => {
    const scan = structuredClone(DESIGN);
    change(scan);
    return Design.over(MODEL, scan);
  };
  const SAME = { differences: [], unseen: [], extra: [] };

  test('is silent when the code is what the design says', () => {
    expect(
      compare(
        design,
        scanOf(() => {}),
      ),
    ).toEqual(SAME);
  });

  test('lists what it found in a file, and prints how much there is', async () => {
    const run = async (scan: object) => {
      await writeFile(join(dir, 'after.json'), JSON.stringify(scan));
      const { stdout, status } = runScript(
        compareScript,
        'design.json',
        'model.json',
        'after.json',
      );
      return { stdout, status, report: await generated('after.compare.txt') };
    };
    const { stdout, status, report } = await run(MODEL);
    expect(status).toBe(1);
    expect(stdout).toMatch(/^Different from the design: \d+\n/);
    expect(stdout).toContain('Read all of after.compare.txt.');
    expect(stdout).not.toContain(EXTEND);
    expect(report).toContain(`missing: ${EXTEND}`);
  });

  test('names what is missing', () => {
    const scan = scanOf(({ behaviors }) => behaviors.added.shift());
    expect(compare(design, scan).differences).toContain(`missing: ${EXTEND}`);
  });

  test('names what the change broke in code it does not design', () => {
    const broken = structuredClone(MODEL);
    broken.relations = broken.relations.slice(0, 1);
    expect(compare(design, Design.over(broken, DESIGN)).differences).toEqual([
      expect.stringContaining('has_state Title primitive|string'),
    ]);
  });

  test('tells overloads apart, though a lone one loses its parameters', () => {
    const loan = (ids: string[]) => ({
      behaviors: ids.map((id) => ({ id, name: 'Extend' })),
    });
    const [plain, byDays, byWeeks] = ['', '(int)', '(Weeks)'].map(
      (parameters) => `behavior|Library.Loan.Extend${parameters}`,
    ) as [string, string, string];
    const differences = (
      before: string[],
      behaviors: object,
      after: string[],
    ) =>
      compare(
        Design.over(loan(before), { behaviors }),
        Design.ofModel(loan(after)),
      ).differences;
    const added = { added: [{ id: byWeeks }] };
    expect(differences([plain], added, [plain])).toEqual([
      `missing: ${byWeeks}`,
    ]);
    expect(differences([plain], added, [byDays, byWeeks])).toEqual([]);
    const removed = { removed: [byDays] };
    expect(differences([byDays, byWeeks], removed, [plain])).toEqual([]);
    expect(differences([byDays, byWeeks], removed, [byDays, byWeeks])).toEqual([
      `still there: ${byDays}`,
    ]);
    const both = { removed: [byDays, byWeeks] };
    expect(differences([byDays, byWeeks], both, [plain])).toHaveLength(1);
  });

  test('names slots nobody designed', () => {
    const scan = scanOf(({ relations }) =>
      relations.added.push(
        slot('has_input', EXTEND, 'primitive|boolean', 'skipChecks', 2),
        slot('has_input', EXTEND, 'primitive|date', 'until', 3),
      ),
    );
    expect(compare(design, scan).extra).toEqual([
      expect.stringContaining('skipChecks'),
      expect.stringContaining('until'),
    ]);
  });

  test('accepts steps added between the designed ones, not a lost one', () => {
    const withSteps = (texts: [string, string][]) =>
      scanOf(({ scenarios }) => {
        scenarios.added[0]!.steps = value(
          texts.map(([kind, text]) => ({ kind, text })),
        );
      });
    const designed: [string, string][] = [
      ['given', 'a loan until 1 May'],
      ['when', 'the reader extends it on 2 May'],
      ['then', 'the extension is refused'],
    ];
    expect(
      compare(design, withSteps([['given', 'a reader'], ...designed])),
    ).toEqual(SAME);
    expect(compare(design, withSteps(designed.slice(1))).differences).toEqual([
      `different: ${REFUSED} has no step "a loan until 1 May" in its place`,
    ]);
  });

  test('finds a scenario no scan shows in the specs, and what nobody designed', () => {
    const governed = structuredClone(DESIGN);
    governed.relations.added.push({
      kind: 'behavior_governs_rule',
      from: USE_CASE,
      to: RULE,
    });
    const scan = scanOf(({ scenarios, buildingBlocks }) => {
      scenarios.added.pop();
      for (const name of ['Fine', 'SeatRow', 'Unit'])
        buildingBlocks.added.push(
          block(`building_block|Library.Loans.${name}`, 'value_object', name),
        );
    });
    const spec = (last: string) =>
      `[Fact]\npublic Task LoanAfterItsDay() => Given("a loan until " +\n  "1 May").When("the reader extends it on 2 May").Then("${last}")`;
    const against = (source: string) =>
      compare(Design.over(MODEL, governed), scan, [source]);
    expect(against(spec('it works')).differences).toEqual([
      `missing: ${REFUSED}`,
    ]);
    const written = spec('the extension is refused');
    expect(against(`/* ${written} */`).differences).toHaveLength(1);
    const { differences, unseen, extra } = against(written);
    expect(differences).toEqual([]);
    expect(unseen).toEqual([
      expect.stringContaining(`${REFUSED}: only the source`),
      expect.stringContaining(`${USE_CASE} behavior_governs_rule`),
    ]);
    expect(extra).toEqual([
      'building_block|Library.Loans.Fine',
      'building_block|Library.Loans.SeatRow',
      'building_block|Library.Loans.Unit',
    ]);
  });

  test('accepts a call that moved into another behavior of the block', () => {
    const helper = 'behavior|Library.Loans.LoansService.Load';
    const scan = (calls: string[]) =>
      scanOf(({ behaviors, relations }) => {
        behaviors.added.push({ id: helper, definition: value('Loads.') });
        relations.added = relations.added.filter(({ to }) => to !== GET);
        relations.added.push(
          { kind: 'exposes', from: LOANS, to: GET },
          { kind: 'exposes', from: SERVICE, to: helper },
          ...calls.map((from) => ({
            kind: 'behavior_invokes_behavior',
            from,
            to: from === USE_CASE ? helper : GET,
            order: 1,
          })),
        );
      });
    expect(compare(design, scan([USE_CASE, helper])).differences).toEqual([]);
    expect(compare(design, scan([helper])).differences).toEqual([
      expect.stringContaining('missing'),
    ]);
  });

  test('asks to check calls a scan shows in another order', () => {
    const scan = scanOf(({ relations }) => {
      const calls = relations.added.filter(
        ({ kind }) => kind === 'behavior_invokes_behavior',
      );
      calls.forEach((call, index) =>
        Object.assign(call, { order: calls.length - index }),
      );
    });
    const { differences, unseen } = compare(design, scan);
    expect(differences).toEqual([]);
    expect(unseen).toEqual([
      expect.stringContaining('Loan Repository.GetBy, then'),
    ]);
  });
});

describe('the checks', () => {
  test('never take a failed build for a good one', () => {
    const failed = (output: string) =>
      problemsOf({ status: 1, output }, ['error']);
    expect(
      failed('/a/App.csproj(3,55): error : Generated contract is stale'),
    ).toEqual(['/a/App.csproj:3  Generated contract is stale']);
    expect(failed('MSBUILD : error MSB1009: no project')).toHaveLength(2);
    expect(
      problemsOf(
        { status: 1, output: '/a/B.cs(1,2): error CS1: Bad [/a/App.csproj]' },
        ['error'],
        () => false,
      ),
    ).not.toEqual([]);
    expect(problemsOf({ status: 0, output: 'fine' }, ['error'])).toEqual([]);
  });

  test('never take a crashed test run for a good one', () => {
    expect(testProblems({ status: 0, output: 'Passed! ' })).toEqual([]);
    expect(
      testProblems({ status: 1, output: 'Test host process crashed' }),
    ).toEqual([
      'Test host process crashed',
      expect.stringContaining('The run crashed'),
      'dotnet test ended with 1.',
    ]);
  });

  test('count the tests of every project', () => {
    const output =
      'Passed! - Failed: 0, Passed: 31\nPassed! - Failed: 0, Passed:  9';
    expect(passedIn({ status: 0, output })).toBe(40);
    expect(passedIn({ status: 0, output: 'No test matches' })).toBe(0);
  });

  test('find specs that never run', () => {
    const spec =
      'public abstract class Lending(Driver driver)\n{\n    [Fact]\n}';
    expect(neverRun(spec, [spec])).toEqual(['Lending']);
    expect(
      neverRun(spec, [
        spec,
        'public sealed class LendingAtApiLevel(Api api)\n    : Lending(api.Driver);',
      ]),
    ).toEqual([]);
  });
});

describe('the tests that reach a change', () => {
  const orders = 'building_block|Shop.Orders';
  const sqlOrders = 'building_block|Shop.SqlOrders';
  const desk = 'building_block|Shop.Desk';
  const load = 'behavior|Shop.Orders.Load';
  const show = 'behavior|Shop.Desk.Show';
  const rule = 'rule|Shop.Only known orders are shown';
  const scenario = `scenario|${rule.split('|')[1]}.Unknown order`;
  const at = (id: string, path: string) => ({ id, source: { path } });
  const model = Design.ofModel({
    buildingBlocks: [
      at(orders, 'Orders.cs'),
      at(sqlOrders, 'SqlOrders.cs'),
      at(desk, 'Desk.cs'),
    ],
    behaviors: [at(load, 'Orders.cs'), at(show, 'Desk.cs')],
    rules: [at(rule, 'Showing.cs')],
    scenarios: [at(scenario, 'Showing.cs')],
    relations: [
      { kind: 'exposes', from: orders, to: load },
      { kind: 'exposes', from: desk, to: show },
      { kind: 'extends', from: sqlOrders, to: orders },
      { kind: 'behavior_invokes_behavior', from: show, to: load },
      { kind: 'behavior_governs_rule', from: show, to: rule },
      { kind: 'scenario_illustrates_rule', from: scenario, to: rule },
    ],
  });
  const sources = new Map([
    ['Orders.cs', 'internal interface Orders;'],
    ['SqlOrders.cs', 'internal sealed class SqlOrders : Orders;'],
    ['Desk.cs', 'internal static class Desk;'],
    ['Money.cs', 'internal readonly record struct Money(int Cents);'],
    [
      'Showing.cs',
      'public abstract class Showing(Driver driver)\n{\n    [Fact]\n}',
    ],
    [
      'ShowingAtApiLevel.cs',
      'public sealed class ShowingAtApiLevel(Api api)\n    : Showing(api.Driver);',
    ],
    [
      'Adding.cs',
      'public sealed class Adding\n{\n    [Theory]\n    void Sum(Money one);\n}',
    ],
  ]);
  const reaching = (...changed: string[]) =>
    testsReaching(changed, sources, model);

  test('are found through callers, from an adapter up to the specs', () => {
    expect(reaching('SqlOrders.cs')).toEqual(['ShowingAtApiLevel']);
    expect(reaching('Desk.cs')).toEqual(['ShowingAtApiLevel']);
  });

  test('are found by the types they name, though no scan shows them', () => {
    expect(reaching('Money.cs')).toEqual(['Adding']);
  });

  test('include changed tests, and those that derive from them', () => {
    expect(reaching('Adding.cs', 'Showing.cs')).toEqual([
      'ShowingAtApiLevel',
      'Adding',
    ]);
    expect(reaching('ShowingAtApiLevel.cs')).toEqual(['ShowingAtApiLevel']);
    expect(reaching()).toEqual([]);
  });

  test('are counted against every class that runs', () => {
    expect(testClassesIn(sources).map(({ name }) => name)).toEqual([
      'ShowingAtApiLevel',
      'Adding',
    ]);
  });
});

test('the docs of a toolkit come from the folder and version restored', () => {
  const assets = {
    packageFolders: { '/cache': {}, '/fallback': {} },
    libraries: {
      'NoesisVision.TechToolkit/0.4.0': {
        type: 'package',
        path: 'noesisvision.techtoolkit/0.4.0',
        files: ['README.md', 'lib/net10.0/A.dll', 'lib/net10.0/A.xml'],
      },
      'NoesisVision.Local/1.0.0': { type: 'project', path: '../Local' },
      'Dapper/2.0.0': {
        type: 'package',
        path: 'dapper/2.0.0',
        files: ['README.md'],
      },
    },
  };
  expect(docsIn(assets, (path) => path.startsWith('/fallback'))).toEqual([
    [
      'NoesisVision.TechToolkit 0.4.0',
      '  /fallback/noesisvision.techtoolkit/0.4.0/README.md',
      '  /fallback/noesisvision.techtoolkit/0.4.0/lib/net10.0/A.xml',
    ].join('\n'),
  ]);
});

describe('C# source', () => {
  test('imports the types a member uses, not those it is named after', () => {
    const start = process.cwd();
    process.chdir(dir);
    const layout = new Layout(design, new Files());
    const types = new Types(design, layout, draftOf(design));
    process.chdir(start);
    expect(types.usingsOf('public void Loan(int days);')).toEqual([]);
    expect(types.usingsOf('public Loan Extend(int days);')).toEqual([
      'Acme.Library.Loans',
    ]);
  });

  test('makes identifiers from the words of the design', () => {
    expect(identifierOf('Overdue loan is not extended')).toBe(
      'OverdueLoanIsNotExtended',
    );
  });

  test('breaks a long list of parameters, one a line', () => {
    const parameters = Array.from(
      { length: 6 },
      (_, index) => `LocalDate aRatherLongName${index}`,
    );
    expect(wrapped('void Extend', parameters, ';').split('\n')).toHaveLength(7);
    expect(wrapped('void Extend', ['int days'], ';')).toBe(
      'void Extend(int days);',
    );
  });

  test('adds a using once, in order', () => {
    const file = new SourceFile(
      'using Acme.B;\n\nnamespace Acme.Library;\n\nclass Loan\n{\n}\n',
    );
    file.use(['Acme.A', 'Acme.B', 'Acme.Library']);
    expect(file.text).toStartWith('using Acme.A;\nusing Acme.B;\n\nnamespace');
  });

  test('never puts a member between an attribute and its method', () => {
    const file = new SourceFile(
      'namespace Acme;\n\nclass Loan\n{\n    [Definition("Long " +\n                "text.")]\n    public void Extend()\n    {\n    }\n}\n',
    );
    file.insertProperties('Loan', ['public int Days { get; }']);
    expect(file.text).toContain(
      'public int Days { get; }\n\n    [Definition("Long " +',
    );
  });

  test('escapes a variable named like a keyword', () => {
    expect(camel('Return')).toBe('@return');
    expect(camel('Loan')).toBe('loan');
  });
});
