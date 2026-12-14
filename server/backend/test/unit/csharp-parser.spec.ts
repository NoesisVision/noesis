import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { CSharpParser } from '#backend/adapters/out/scanners/code-parsers/csharp-parser';
import { ScenarioId } from '#backend/app/element-id';
import { normalizeCode } from '#backend/app/scanners/code-normalizer/code-normalizer';
import {
  CodeModelFile,
  ParseManifest,
} from '#backend/app/scanners/code-parsers/code-model';
import { readMetadata } from '#backend/app/scanners/metadata-reader/metadata-reader';
import type { Scanner } from '#backend/app/scanners/scanner';
import type { BuildDiagnostic } from '#backend/app/scanners/system-model-builder/shared/diagnostics';
import { NamespaceConfig } from '#backend/app/scanners/system-model-builder/shared/namespace-config';
import { byCodeUnit } from '#backend/app/scanners/system-model-builder/shared/ordering';
import { SystemModelBuilder } from '#backend/app/scanners/system-model-builder/system-model-builder';
import { SystemModel } from '#backend/app/system-model/system-model';
import { SystemModelId } from '#backend/app/system-model/system-model-id';
import {
  DELEGATES,
  DTOS,
  EXCLUSIONS,
  INVOKES,
  IN_NEITHER_LIBRARY_NOR_UNIT,
  LAYERS,
  LAYERS_NOT_WRITTEN,
  LAYER_OF,
  LAYER_WARNINGS,
  LIBRARIES,
  MODULES,
  SOURCE_OF_TRUTH_FALSE,
  SPECS,
  STATE,
  STATE_WITHOUT_A_WORD,
  UNIONS,
  UNITS,
  UNREACHED,
  behavior as invocation,
  specRelationsOf,
} from '../support/csharp-fixture-expectations';
import { fixedClock } from '../support/fixed-clock';
import {
  blocksOfLibrary,
  blocksUnder,
  copiedStateOf,
  extendsOf,
  inputOf,
  invokedTargetsOf,
  invokesOf,
  layersHolding,
  modulesOfUnit,
  outputOf,
  stateOf,
  workersHeldBy,
} from '../support/relations';
import { scannerOver } from '../support/test-scanner';
import { NOW, type TestNoesis, testNoesis } from './test-noesis';

/*
 * The C# parser runs `noesis-parse-csharp`; the scanner builds the system
 * model of what it wrote. Here
 * the tool is a bun script (test/support/fake-parse-csharp.ts) that copies the
 * .NET parser's golden code model of the fixture solution under
 * code-parsers/dotnet/test/fixtures into `--out`, so the whole chain runs without
 * .NET. The real tool runs over the same fixture in
 * test/e2e-toolchain/csharp-parser.e2e.spec.ts.
 */

const REPOSITORY = join(import.meta.dir, '..', '..', '..', '..');
const FIXTURE = join(REPOSITORY, 'code-parsers', 'dotnet', 'test', 'fixtures');
const GOLDEN = join(
  REPOSITORY,
  'code-parsers',
  'dotnet',
  'test',
  'Noesis.Parser.Tests',
  'golden',
);
const FAKE_TOOL = join(
  import.meta.dir,
  '..',
  'support',
  'fake-parse-csharp.ts',
);
const FIXTURE_SOURCES = 'code-parsers/dotnet/test/fixtures';
const SOURCES = `${FIXTURE_SOURCES}/CSharpSyntax/Projection`;

let t: TestNoesis;
let scanner: Scanner;

/** The fixture's own namespace settings. */
const FIXTURE_NAMESPACES = NamespaceConfig.of(
  await Bun.file(join(FIXTURE, '.noesis', 'settings.json')).json(),
);

/** What the builder reports of the golden code model, which a scan only logs. */
async function buildDiagnosticsOfGolden(): Promise<readonly BuildDiagnostic[]> {
  const manifest = ParseManifest.parse(
    await Bun.file(join(GOLDEN, 'manifest.json')).json(),
  );
  const files = await Promise.all(
    manifest.artifacts.map(async ({ file }) =>
      CodeModelFile.parse(await Bun.file(join(GOLDEN, basename(file))).json()),
    ),
  );
  return new SystemModelBuilder({ namespaces: FIXTURE_NAMESPACES }).build(
    readMetadata(normalizeCode({ manifest, files })),
  ).diagnostics;
}

/** A scanner whose parser runs the fake tool with `flags` of its own. */
const scannerWith = (
  flags: string[],
  namespaces: NamespaceConfig = FIXTURE_NAMESPACES,
) =>
  scannerOver(
    t.noesis,
    new CSharpParser({
      noesis: t.noesis,
      command: ['bun', FAKE_TOOL, ...flags],
    }),
    namespaces,
    fixedClock(NOW),
  );

beforeEach(async () => {
  t = await testNoesis();
  scanner = scannerWith(['--golden', GOLDEN]);
});

afterEach(() => t.cleanup());

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id);
const block = (name: string) => `building_block|Projection.Blocks.${name}`;
const form = (name: string) =>
  `behavior|Projection.Behaviors.BehaviorForms.${name}`;

describe('Scanning through the C# parser', () => {
  it('runs the first stage into a fresh .noesis/tmp/<uuid>/, over the repository root, named after it', async () => {
    const record = join(t.root, 'fake-parse-args.json');
    await scannerWith(['--golden', GOLDEN, '--record', record]).scan();

    const args = (await Bun.file(record).json()) as string[];
    const out = args[args.indexOf('--out') + 1];
    expect<unknown>(args).toEqual([
      '--golden',
      GOLDEN,
      '--record',
      record,
      t.root,
      '--out',
      out,
      '--repository-root',
      t.root,
      '--repository',
      basename(t.root),
      '--cache',
      t.noesis.resolve('cache', 'parser', 'csharp'),
    ]);
    expect<unknown>(out).toMatch(
      new RegExp(`^${t.noesis.resolve('tmp')}/[0-9a-f-]{36}$`),
    );
  });

  it('builds the system model of the code model the parser wrote', async () => {
    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(SystemModelId.safeParse(model.id).success).toBe(true);
    expect<unknown>(model.name).toBe(basename(t.root));
    expect<unknown>(model.scanned_at).toBe(NOW);

    // CSharpSyntax is skipped by .noesis/settings.json, *.ExcludedNamespace
    // excluded; only namespaces that hold a block become modules.
    expect<unknown>(ids(model.modules)).toEqual(MODULES);
    expect<unknown>(
      model.modules.find((m) => m.id === 'module|Projection.Blocks')?.source,
    ).toEqual({
      path: `${SOURCES}/Blocks/BlockKinds.cs`,
      startLine: 5,
      endLine: 5,
    });

    // One block per annotation; nested types get the enclosing type's name
    // first; a name override that is no element name gives way to the code's
    // name; neither the delegate, the unannotated types nor the excluded
    // namespace's block appear.
    expect<unknown>(
      model.buildingBlocks
        .filter((b) => b.id.startsWith('building_block|Projection.Blocks.'))
        .map((b) => [b.id, b.type]),
    ).toEqual([
      [block('AbstractBlock'), 'entity'],
      [block('AggregateBlock'), 'aggregate'],
      [block('AggregateBlock NestedEvent'), 'event'],
      [block('AggregateBlock Repository'), 'repository'],
      [block('ApplicationServiceBlock'), 'application_service'],
      [block('CommandBlock'), 'command'],
      [block('CommandWithDtoState'), 'command'],
      [block('DomainServiceBlock'), 'domain_service'],
      ...DTOS.blocks,
      [block('EntityBlock'), 'entity'],
      [block('EnumBlock'), 'value_object'],
      [block('EventBlock'), 'event'],
      [block('EventInterfaceBlock'), 'event'],
      [block('ExternalIntegrationBlock'), 'gateway'],
      [block('FactoryBlock'), 'factory'],
      [block('GenericRepositoryBlock'), 'repository'],
      [block('ImplementsBlocksAndOthers'), 'entity'],
      [block('NameOverrideIsNoElementName'), 'value_object'],
      [block('Named nested entity'), 'entity'],
      [block('QueryBlock'), 'query'],
      [block('RecordStructBlock'), 'value_object'],
      [block('StructBlock'), 'value_object'],
      [block('ValueObjectBlock'), 'value_object'],
      [block('ValueObjectInterfaceBlock'), 'value_object'],
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toContain(
      'building_block|OtherProject.Projection.BlockFromOtherProject',
    );
    expect<unknown>(ids(model.buildingBlocks)).not.toContain(
      'building_block|Projection.ExcludedNamespace.ExcludedBlock',
    );

    const aggregate = model.buildingBlocks.find(
      (b) => b.id === block('AggregateBlock'),
    );
    expect<unknown>(aggregate).toMatchObject({
      definition: 'An aggregate with a *short* description.',
      source: {
        path: `${SOURCES}/Blocks/BlockKinds.cs`,
        startLine: 8,
        endLine: 47,
      },
    });
    // Members of any visibility, the static one too; `_entities` is one
    // with `Entities`, and the dictionary and the unannotated interface have
    // no word in the model.
    expect<unknown>(stateOf(model, block('AggregateBlock'))).toEqual([
      ['Entities', block('EntityBlock'), '*'],
      ['Enum', block('EnumBlock'), '1'],
      ['OptionalValueObject', block('ValueObjectBlock'), '0..1'],
      ['OptionalPrimitive', 'primitive|datetime', '0..1'],
      ['InternalIsProperty', 'primitive|integer', '1'],
      ['StaticIsProperty', 'primitive|integer', '1'],
    ]);
    // Positional record properties are properties too.
    expect<unknown>(stateOf(model, block('CommandBlock'))).toEqual([
      ['Id', block('ValueObjectBlock'), '1'],
      ['Note', 'primitive|string', '0..1'],
    ]);
    expect<unknown>(stateOf(model, block('EnumBlock'))).toEqual([]);
    // An interface is a value object or an event with the state it declares.
    expect<unknown>(stateOf(model, block('ValueObjectInterfaceBlock'))).toEqual(
      [['Value', 'primitive|integer', '1']],
    );
    expect<unknown>(stateOf(model, block('EventInterfaceBlock'))).toEqual([
      ['Id', block('ValueObjectBlock'), '1'],
    ]);
    // A class, a record struct and an interface are dtos with the state they
    // declare, and a command holds a dto as state.
    for (const [id, expected] of Object.entries(DTOS.state))
      expect<unknown>(stateOf(model, id)).toEqual(expected);
    // Direct supertypes that are blocks only (R4.4).
    expect<unknown>(
      extendsOf(model, block('ImplementsBlocksAndOthers')),
    ).toEqual([block('AbstractBlock'), block('ExternalIntegrationBlock')]);

    // Public methods become behaviors: static ones too;
    // not the technical, non-public ones nor the operator. Each overload is a
    // behavior of its own; Task<T> is unwrapped, Task is void.
    expect<unknown>(
      model.behaviors
        .filter((b) => b.id.startsWith('behavior|Projection.Behaviors.'))
        .map((b) => [b.id, inputOf(model, b.id), outputOf(model, b.id)]),
    ).toEqual([
      [form('ArrayOutput'), [], [[block('ValueObjectBlock'), '*']]],
      [form('CollectionOutput'), [], [[block('ValueObjectBlock'), '*']]],
      [DTOS.behavior, DTOS.input, DTOS.output],
      [form('EntryPointCommand'), [], []],
      [form('EntryPointQuery'), [], [[block('ValueObjectBlock'), '1']]],
      [form('InputWithoutWord'), [], []],
      [form('Named behavior'), [], []],
      [
        form('OptionalInputs'),
        [
          ['nullable', block('ValueObjectBlock'), '0..1'],
          ['withDefault', 'primitive|integer', '0..1'],
        ],
        [],
      ],
      [form('OptionalOutput'), [], [[block('ValueObjectBlock'), '0..1']]],
      [form('Overloaded(int)'), [['first', 'primitive|integer', '1']], []],
      [
        form('Overloaded(int, int)'),
        [
          ['first', 'primitive|integer', '1'],
          ['second', 'primitive|integer', '1'],
        ],
        [],
      ],
      [
        form('StaticFactory'),
        [],
        [['building_block|Projection.Behaviors.BehaviorForms', '1']],
      ],
      [form('TaskOutputIsVoid'), [], []],
      [form('TaskOutputUnwrapped'), [], [[block('ValueObjectBlock'), '1']]],
      // A behavior of an application service that returns a delegate takes the
      // delegate's input and gives its output; its own parameters are none. A
      // delegate outside the scan other than a use case gives neither.
      [
        'behavior|Projection.Behaviors.UseCaseService.Accepts',
        [['value', block('ValueObjectBlock'), '1']],
        [['primitive|boolean', '1']],
      ],
      [
        'behavior|Projection.Behaviors.UseCaseService.Describe a number',
        [['input', 'primitive|integer', '1']],
        [['primitive|string', '1']],
      ],
      ['behavior|Projection.Behaviors.UseCaseService.Doubles', [], []],
      [
        'behavior|Projection.Behaviors.UseCaseService.Identify',
        [['input', 'primitive|string', '1']],
        [[block('ValueObjectBlock'), '1']],
      ],
    ]);
    // The calls of a use case's lambda are those of the behavior that returns it.
    expect<unknown>(
      invokedTargetsOf(
        model,
        'behavior|Projection.Behaviors.UseCaseService.Identify',
      ),
    ).toEqual(['behavior|Projection.Invocations.Reached.ByUseCase']);
    expect<unknown>(
      model.behaviors.find((b) => b.id === form('Named behavior')),
    ).toMatchObject({
      definition: 'Named by its annotation.',
      source: {
        path: `${SOURCES}/Behaviors/BehaviorForms.cs`,
        startLine: 17,
        endLine: 18,
      },
    });
    // An annotated private method is a behavior with nothing on it to say so;
    // an explicit interface implementation and a member inherited from a
    // non-block base give the block no behavior of their own.
    expect<unknown>(ids(model.behaviors)).toContain(
      invocation('CallChains.Private behavior'),
    );
    expect<unknown>(ids(model.behaviors)).not.toContain(
      invocation('ExplicitBlockImplementor.Contract'),
    );
    expect<unknown>(ids(model.behaviors)).not.toContain(
      invocation('SatisfiedByBaseMember.Provided'),
    );
  });

  it('builds the rules, scenarios, manual processes and actors of the specs of the fixture', async () => {
    const model = SystemModel.parse(await scanner.scan());
    const rule = (name: string) => `rule|Projection.Behaviors.${name}`;
    const otherRule = 'rule|OtherProject.Projection.Targets are reached';

    // Two fields that agree are one rule; a rule whose behavior is no
    // behavior of the scan is dropped with its scenario; a given name that is
    // no element name gives way to the field's.
    expect<unknown>(
      model.rules.map(({ id, kind, source }) => [id, kind, source.path]),
    ).toEqual([
      [
        otherRule,
        'coordination',
        `${FIXTURE_SOURCES}/CSharpSyntax.OtherProject/SpecsInOtherProject.cs`,
      ],
      [
        rule('Commands are accepted'),
        'validation',
        `${SOURCES}/Specs/SpecDeclarations.cs`,
      ],
      [
        rule('DTO changes are checked'),
        'state_change',
        `${SOURCES}/Specs/SpecDeclarations.cs`,
      ],
      [
        rule('Numbers are described in decimal'),
        'computation',
        `${SOURCES}/Specs/SpecDeclarations.cs`,
      ],
      [
        rule('Settings are read'),
        'configuration',
        `${SOURCES}/Specs/SpecDeclarations.cs`,
      ],
    ]);
    expect<unknown>(ids(model.manualProcesses)).toEqual(SPECS.manualProcesses);
    expect<unknown>(ids(model.actors)).toEqual(SPECS.actors);
    expect<unknown>(ids(model.scenarios)).toEqual(SPECS.scenarios);
    expect<unknown>(
      model.scenarios.find(
        (scenario) =>
          scenario.id ===
          'scenario|Ordering by hand.Clerk describes what the client sent',
      ),
    ).toMatchObject({
      name: 'Clerk describes what the client sent',
      steps: [
        { kind: 'given', text: 'the clerk describes a number' },
        { kind: 'when', text: 'the client sends a command' },
        { kind: 'when', text: 'the clerk describes it' },
        { kind: 'then', text: 'the client reads the description' },
      ],
      examples: null,
      source: { path: `${SOURCES}/Specs/ProcessScenarios.cs` },
    });
    expect<unknown>(
      model.scenarios.find((scenario) =>
        scenario.id.endsWith('.A number is described'),
      )?.examples,
    ).toEqual({
      header: ['number', 'description'],
      rows: [
        ['1', '1'],
        ['10', '10'],
      ],
    });

    // Each pair once, however many fields or steps give it; a step naming no
    // behavior of the scan gives none.
    expect<unknown>(specRelationsOf(model)).toEqual(SPECS.relations);
    expect<unknown>(
      model.relations
        .filter(({ kind }) => kind.startsWith('scenario_illustrates_'))
        .map(({ from, to }) => [from, to]),
    ).toEqual(
      model.scenarios.map(({ id }) => [
        id,
        ScenarioId.illustrated(ScenarioId.parse(id)),
      ]),
    );
  });

  it('derives invokes from the invocation chains of the fixture, by the rules of section 11', async () => {
    const model = SystemModel.parse(await scanner.scan());

    const invocations = model.behaviors.filter(
      (b) =>
        b.id.startsWith('behavior|Projection.Invocations.') &&
        !b.id.startsWith('behavior|Projection.Invocations.Reached.'),
    );
    expect<unknown>(
      Object.fromEntries(
        invocations.map((b) => [b.id, invokedTargetsOf(model, b.id)]),
      ),
    ).toEqual(INVOKES);
    // In the order of the calls: the implementors' calls, attributed to the
    // interface's behavior, by their place in the source (R11.3).
    expect<unknown>(
      invokesOf(model, invocation('GenericBlockInterface.Load')),
    ).toEqual([
      invocation('Reached.ByClosedImplementor'),
      invocation('Reached.ByOpenImplementor'),
      invocation('Reached.ByImplementedTwiceA'),
      invocation('Reached.ByImplementedTwiceB'),
    ]);

    // The leaves invoke nothing, and some of them nothing reaches.
    const leaves = model.behaviors.filter((b) =>
      b.id.startsWith('behavior|Projection.Invocations.Reached.'),
    );
    expect<unknown>(leaves.length).toBeGreaterThan(40);
    expect<unknown>(
      leaves.every((b) => invokesOf(model, b.id).length === 0),
    ).toBe(true);
    const reachedByAnyone = new Set<string>(
      model.relations
        .filter(({ kind }) => kind === 'behavior_invokes_behavior')
        .map(({ to }) => to),
    );
    for (const leaf of UNREACHED) {
      expect<unknown>(ids(leaves)).toContain(leaf);
      expect<unknown>(reachedByAnyone.has(leaf)).toBe(false);
    }
  });

  it('builds C# unions as blocks with their state, behaviors and invocations', async () => {
    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(blocksUnder(model, 'Projection.Unions')).toEqual(
      UNIONS.blocks,
    );
    for (const [id, state] of Object.entries(UNIONS.state))
      expect<unknown>(stateOf(model, id)).toEqual(state);
    expect<unknown>(
      Object.fromEntries(
        model.behaviors
          .filter((b) => b.id.startsWith('behavior|Projection.Unions.'))
          .map((b) => [
            b.id,
            {
              input: inputOf(model, b.id),
              output: outputOf(model, b.id),
              invokes: invokesOf(model, b.id),
            },
          ]),
      ),
    ).toEqual(UNIONS.behaviors);
  });

  it('leaves out what ExcludeFromScan marks: types, namespaces and members, while calls pass through an excluded method', async () => {
    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(blocksUnder(model, 'Projection.Exclusions')).toEqual(
      EXCLUSIONS.blocks,
    );
    expect<unknown>(
      ids(model.modules).filter((id) =>
        `${id}.`.startsWith('module|Projection.Exclusions.'),
      ),
    ).toEqual(EXCLUSIONS.modules);
    expect<unknown>(
      ids(model.behaviors).filter((id) =>
        id.startsWith('behavior|Projection.Exclusions.'),
      ),
    ).toEqual(EXCLUSIONS.behaviors);
    for (const [id, { inputs, output }] of Object.entries(
      EXCLUSIONS.signatures,
    )) {
      expect<unknown>([
        id,
        model.relations
          .filter((r) => r.kind === 'has_input' && r.from === id)
          .map((r) => (r.kind === 'has_input' ? [r.name, r.position] : [])),
      ]).toEqual([id, inputs]);
      expect<unknown>([id, outputOf(model, id)]).toEqual([id, output]);
    }
    expect<unknown>(stateOf(model, EXCLUSIONS.record)).toEqual(
      EXCLUSIONS.stateOfRecord,
    );
    expect<unknown>(stateOf(model, EXCLUSIONS.holder)).toEqual(
      EXCLUSIONS.stateOfHolder,
    );
    expect<unknown>(invokedTargetsOf(model, EXCLUSIONS.caller)).toEqual(
      EXCLUSIONS.invokesOfCaller,
    );
    expect<unknown>(inputOf(model, EXCLUSIONS.caller)).toEqual(
      EXCLUSIONS.inputOfCaller,
    );
    expect<unknown>(extendsOf(model, EXCLUSIONS.derived)).toEqual(
      EXCLUSIONS.extendsOfDerived,
    );
    const ends = new Set<string>(
      model.relations.flatMap(({ from, to }) => [from, to]),
    );
    for (const dropped of [
      ...EXCLUSIONS.blocksToDrop,
      ...EXCLUSIONS.behaviorsToDrop,
    ])
      expect<unknown>(ends.has(dropped)).toBe(false);
  });

  it('says of each marked block an exclusion drops what excludes it, and nothing else of an exclusion', async () => {
    const diagnostics = await buildDiagnosticsOfGolden();

    expect<unknown>(
      diagnostics
        .filter(
          ({ level, message }) =>
            level === 'info' && /from the scan|exclusion/.test(message),
        )
        .map(({ level, message }) => [level, message]),
    ).toEqual(EXCLUSIONS.diagnostics.map((message) => ['info', message]));
    // The excluded delegate declares nothing, so nothing is said of it.
    expect<unknown>(
      diagnostics.filter(({ message }) =>
        message.includes('ExcludedDelegateBlock'),
      ),
    ).toEqual([]);
  });

  it('warns of ApplyOnNamespace on a nested type, which it ignores, and of nothing else in the fixture', async () => {
    const diagnostics = await buildDiagnosticsOfGolden();

    expect<unknown>(
      diagnostics
        .filter(({ level }) => level === 'warning')
        .map(({ message, source }) => [message, source?.path]),
    ).toEqual([
      ...EXCLUSIONS.warnings.map((message) => [
        message,
        `${FIXTURE_SOURCES}/CSharpSyntax/Projection/Exclusions/ExcludeFromScan.cs`,
      ]),
      ...LAYER_WARNINGS.map((message) => [
        message,
        `${FIXTURE_SOURCES}/CSharpSyntax/Projection/Layers/Layers.cs`,
      ]),
    ]);
  });

  it('reports the type that names a second layer for a namespace, and no other layer annotation (S3)', async () => {
    const diagnostics = await buildDiagnosticsOfGolden();

    expect<unknown>(
      diagnostics.filter(({ message }) => message.includes('the layer')),
    ).toEqual([
      {
        level: 'info',
        message:
          'T:CSharpSyntax.Projection.Layers.ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer names the layer "Second namespace layer" for the namespace CSharpSyntax.Projection.Layers.ConflictingNamespaceLayers, which has the layer "First namespace layer" of T:CSharpSyntax.Projection.Layers.ConflictingNamespaceLayers.AFirstDeclaresNamespaceLayer, which came first; ignored',
        source: expect.objectContaining({
          path: `${FIXTURE_SOURCES}/CSharpSyntax/Projection/Layers/Layers.cs`,
        }),
      },
    ]);
  });

  it('puts a block in the layer its type, else its namespace, else its assembly names, and writes the layers that hold a block (S3)', async () => {
    const model = SystemModel.parse(await scanner.scan());

    for (const [id, layer] of Object.entries(LAYER_OF))
      expect<unknown>([id, layersHolding(model, id)]).toEqual([
        id,
        layer === null ? [] : [`layer|${layer}`],
      ]);
    // No other block is in a layer.
    expect<unknown>(
      model.relations
        .filter(({ kind }) => kind === 'layer_contains_block')
        .map(({ to }) => to)
        .sort(byCodeUnit),
    ).toEqual(
      Object.keys(LAYER_OF)
        .filter((id) => LAYER_OF[id] !== null)
        .sort(byCodeUnit),
    );

    expect<unknown>(
      model.layers.map((layer) => [layer.id, layer.name, layer.source.path]),
    ).toEqual(
      LAYERS.map(([name, path]) => [
        `layer|${name}`,
        name,
        `${FIXTURE_SOURCES}/${path}`,
      ]),
    );
    // A type's annotation gives its lines, an assembly's the project directory alone.
    expect<unknown>(
      model.layers.find((layer) => layer.name === 'Assembly')?.source,
    ).toEqual({
      path: `${FIXTURE_SOURCES}/CSharpSyntax.OtherProject`,
      startLine: null,
      endLine: null,
    });
    expect<unknown>(
      model.layers.find((layer) => layer.name === 'Nested own')?.source,
    ).toEqual({
      path: `${FIXTURE_SOURCES}/CSharpSyntax/Projection/Layers/Layers.cs`,
      startLine: 19,
      endLine: 21,
    });

    const written = model.layers.map((layer) => layer.name);
    for (const name of LAYERS_NOT_WRITTEN)
      expect<unknown>(written).not.toContain(name);
  });

  it('gives a block of any kind the state it holds: its members of any visibility typed by a primitive or a data block, and says which state is a copy', async () => {
    const model = SystemModel.parse(await scanner.scan());

    for (const [id, state] of Object.entries(STATE))
      expect<unknown>([id, stateOf(model, id)]).toEqual([id, state]);
    for (const id of Object.keys(STATE))
      expect<unknown>([id, copiedStateOf(model, id)]).toEqual([
        id,
        SOURCE_OF_TRUTH_FALSE[id] ?? [],
      ]);
    expect<unknown>(
      (await buildDiagnosticsOfGolden())
        .filter(({ message }) => message.includes('.Projection.State.'))
        .map(({ level, message }) => [level, message]),
    ).toEqual(STATE_WITHOUT_A_WORD.map((message) => ['debug', message]));
  });

  it('gives a block no relation for a member typed by a block that does the work, and says nothing of it', async () => {
    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(workersHeldBy(model)).toEqual([]);
    expect<unknown>(
      (await buildDiagnosticsOfGolden())
        .filter(({ message }) => message.includes('.Projection.Collaborators.'))
        .map(({ level, message }) => [level, message]),
    ).toEqual([]);
    expect(
      (await buildDiagnosticsOfGolden()).filter(({ message }) =>
        // The word, not the fixture's identifiers that carry it.
        /\bcollaborators?\b/.test(message),
      ),
    ).toEqual([]);
  });

  it('drops every delegate: none is a block or has a behavior, whatever annotation it carries, and each marked one is reported', async () => {
    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(blocksUnder(model, 'Projection.Delegates')).toEqual(
      DELEGATES.blocks,
    );
    expect<unknown>(
      ids(model.behaviors).filter((id) =>
        id.startsWith('behavior|Projection.Delegates.'),
      ),
    ).toEqual(DELEGATES.behaviors);
    const [caller] = DELEGATES.behaviors;
    expect<unknown>(inputOf(model, caller)).toEqual(DELEGATES.inputOfCaller);
    expect<unknown>(invokesOf(model, caller)).toEqual([]);
    const known = new Set<string>([
      ...ids(model.buildingBlocks),
      ...ids(model.behaviors),
      ...model.relations.flatMap(({ from, to }) => [from, to]),
    ]);
    for (const dropped of DELEGATES.dropped)
      expect<unknown>([dropped, known.has(dropped)]).toEqual([dropped, false]);
    expect<unknown>(
      (await buildDiagnosticsOfGolden())
        .filter(({ message }) =>
          /is a delegate|is marked a behavior but is no/.test(message),
        )
        .map(({ level, message }) => [level, message])
        .sort(([, a], [, b]) => byCodeUnit(a!, b!)),
    ).toEqual(DELEGATES.diagnostics.map((message) => ['info', message]));
  });

  it('writes a library and a deployable unit only where an assembly attribute says so, with the blocks and the modules in them (S7)', async () => {
    const model = SystemModel.parse(await scanner.scan());
    const directory = (path: string) => ({
      path: `${FIXTURE_SOURCES}/${path}`,
      startLine: null,
      endLine: null,
    });

    // The library that declares no block is not written.
    expect<unknown>(model.libraries).toEqual(
      LIBRARIES.map(({ name, sourcePath }) => ({
        id: `library|${name}`,
        name,
        definition: null,
        source: directory(sourcePath),
      })),
    );
    for (const { name, blocks } of LIBRARIES)
      expect<unknown>([
        name,
        blocksOfLibrary(model, `library|${name}`),
      ]).toEqual([name, [...blocks].sort(byCodeUnit)]);

    // The unit without modules is written.
    expect<unknown>(model.deployableUnits).toEqual(
      UNITS.map(({ name, sourcePath }) => ({
        id: `deployable_unit|${name}`,
        name,
        definition: null,
        source: directory(sourcePath),
      })),
    );
    for (const { name, modules } of UNITS) {
      const built = modulesOfUnit(model, `deployable_unit|${name}`);
      expect<unknown>([name, built]).toEqual([
        name,
        [...modules].sort(byCodeUnit),
      ]);
    }

    expect<unknown>(ids(model.buildingBlocks)).toContain(
      IN_NEITHER_LIBRARY_NOR_UNIT.block,
    );
    expect<unknown>(ids(model.modules)).toContain(
      IN_NEITHER_LIBRARY_NOR_UNIT.module,
    );
    const contained = model.relations
      .filter(
        ({ kind }) =>
          kind === 'library_contains_block' || kind === 'unit_contains_module',
      )
      .map(({ to }) => to);
    expect<unknown>(contained).not.toContain(IN_NEITHER_LIBRARY_NOR_UNIT.block);
    expect<unknown>(contained).not.toContain(
      IN_NEITHER_LIBRARY_NOR_UNIT.module,
    );
  });

  it('maps every namespace to itself without namespace settings', async () => {
    const model = await scannerWith(
      ['--golden', GOLDEN],
      NamespaceConfig.of({}),
    ).scan();

    expect<unknown>(ids(model.modules)).toEqual([
      'module|CSharpSyntax',
      'module|CSharpSyntax.OtherProject',
      'module|CSharpSyntax.OtherProject.Projection',
      'module|CSharpSyntax.OtherProject.Projection.Layers',
      'module|CSharpSyntax.OtherProject.Projection.Layers.WithNamespaceLayer',
      'module|CSharpSyntax.Projection',
      'module|CSharpSyntax.Projection.Behaviors',
      'module|CSharpSyntax.Projection.Blocks',
      'module|CSharpSyntax.Projection.Collaborators',
      'module|CSharpSyntax.Projection.Delegates',
      'module|CSharpSyntax.Projection.ExcludedNamespace',
      'module|CSharpSyntax.Projection.Exclusions',
      'module|CSharpSyntax.Projection.Exclusions.ExcludedByNamespace',
      'module|CSharpSyntax.Projection.Exclusions.ExcludedByNamespaceButSibling',
      'module|CSharpSyntax.Projection.Exclusions.NamespaceExclusionOnNestedType',
      'module|CSharpSyntax.Projection.Invocations',
      'module|CSharpSyntax.Projection.Layers',
      'module|CSharpSyntax.Projection.Layers.ConflictingNamespaceLayers',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerFromMainProject.SubNamespace',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerFromOtherProject',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerFromOtherProject.SubNamespace',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerOfExcludedType',
      'module|CSharpSyntax.Projection.Layers.NamespaceLayerOnNestedType',
      'module|CSharpSyntax.Projection.Layers.SameNamespaceLayerTwice',
      'module|CSharpSyntax.Projection.Layers.WithNamespaceLayer',
      'module|CSharpSyntax.Projection.Layers.WithNamespaceLayer.SubNamespace',
      'module|CSharpSyntax.Projection.Layers.WithNamespaceLayer.WithNearerNamespaceLayer',
      'module|CSharpSyntax.Projection.Layers.WithNamespaceLayerButSibling',
      'module|CSharpSyntax.Projection.State',
      'module|CSharpSyntax.Projection.Unions',
      'module|CSharpSyntax.TransitiveLibrary',
      'module|CSharpSyntax.UnreferencedExecutable',
    ]);
  });

  it('fails with the tool output when the first stage exits with an error', async () => {
    await expect<unknown>(scannerWith(['--fail', '2']).scan()).rejects.toThrow(
      /exit code 2[\s\S]*failing as asked/,
    );
  });

  it('fails when the first stage wrote no manifest', async () => {
    await expect<unknown>(scannerWith([]).scan()).rejects.toThrow(
      'no readable manifest',
    );
  });

  it('fails when the tool is not installed', async () => {
    const missing = scannerOver(
      t.noesis,
      new CSharpParser({
        noesis: t.noesis,
        command: ['noesis-parse-csharp-that-does-not-exist'],
      }),
      FIXTURE_NAMESPACES,
      fixedClock(NOW),
    );

    await expect<unknown>(missing.scan()).rejects.toThrow('Cannot run');
  });

  it('removes its tmp directory after a scan, whether it succeeds or fails', async () => {
    await scanner.scan();
    await expect<unknown>(
      scannerWith(['--fail', '2']).scan(),
    ).rejects.toThrow();
    await expect<unknown>(scannerWith([]).scan()).rejects.toThrow();

    expect<unknown>(await readdir(t.noesis.resolve('tmp'))).toEqual([]);
  });
});
