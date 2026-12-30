import { beforeAll, describe, expect, it } from 'bun:test';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CSharpParser } from '#backend/adapters/out/scanners/code-parsers/csharp-parser';
import { ScannerSettingsFileRepository } from '#backend/adapters/out/store/scanner-settings.repository';
import { systemClock } from '#backend/app/clock';
import { normalizeCode } from '#backend/app/scanners/code-normalizer/code-normalizer';
import {
  CodeModelFile,
  ParseManifest,
} from '#backend/app/scanners/code-parsers/code-model';
import { readMetadata } from '#backend/app/scanners/metadata-reader/metadata-reader';
import { byCodeUnit } from '#backend/app/scanners/system-model-builder/shared/ordering';
import { SystemModelBuilder } from '#backend/app/scanners/system-model-builder/system-model-builder';
import { SystemModel } from '#backend/app/system-model/system-model';
import { NoesisDir } from '#backend/platform/files/noesis-dir';
import {
  DELEGATES,
  DTOS,
  EXCLUSIONS,
  INVOKES,
  LAYERS,
  LAYER_OF,
  EMBEDDING_MODULES,
  LIBRARIES,
  MODULES,
  SOURCE_OF_TRUTH_FALSE,
  SPECS,
  STATE,
  UNIONS,
  UNITS,
  UNREACHED,
  specRelationsOf,
} from '../support/csharp-fixture-expectations';
import {
  blocksOfLibrary,
  modulesEmbedding,
  blocksUnder,
  copiedStateOf,
  extendsOf,
  inputOf,
  invokedTargetsOf,
  layersHolding,
  modulesOfUnit,
  outputOf,
  stateOf,
  workersHeldBy,
} from '../support/relations';
import { scannerOver } from '../support/test-scanner';

const REPOSITORY = resolve(import.meta.dir, '../../../..');
const FIXTURE = join(REPOSITORY, 'code-parsers', 'dotnet', 'test', 'fixtures');
const CLI_PROJECT = join(
  REPOSITORY,
  'code-parsers',
  'dotnet',
  'src',
  'Noesis.Parser.Cli',
);

const FIRST_STAGE_BUDGET_MS = 180_000;
const BUILD_BUDGET_MS = 2_000;

let command: string[];

const SKIP_TOOLKITS = ['--exclude-projects', 'NoesisVision.*'];

async function run(
  cmd: string[],
  cwd: string,
): Promise<{ out: string; err: string }> {
  const process = Bun.spawn(cmd, { cwd, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  if (code !== 0)
    throw new Error(`${cmd.join(' ')} failed (${code}):\n${out}${err}`);
  return { out, err };
}

beforeAll(async () => {
  await run(
    [
      'dotnet',
      'build',
      CLI_PROJECT,
      '-c',
      'Release',
      '-v',
      'quiet',
      '--nologo',
    ],
    REPOSITORY,
  );
  const binaries = join(CLI_PROJECT, 'bin', 'Release');
  const [framework] = await readdir(binaries);
  if (framework === undefined)
    throw new Error(`nothing built under ${binaries}`);
  command = ['dotnet', join(binaries, framework, 'noesis-parse-csharp.dll')];
}, FIRST_STAGE_BUDGET_MS);

describe('the fixture solution through the C# parser (e2e)', () => {
  it(
    'scans the solution with noesis-parse-csharp and builds the system model within budget',
    async () => {
      const noesis = new NoesisDir(FIXTURE);
      const { namespaces: config } = await new ScannerSettingsFileRepository(
        noesis,
      ).repositorySettings();
      const scanner = scannerOver(
        noesis,
        new CSharpParser({ noesis, command: [...command, ...SKIP_TOOLKITS] }),
        config,
        systemClock,
      );

      const outDir = await mkdtemp(join(tmpdir(), 'noesis-e2e-csharp-'));
      let manifest: ParseManifest;
      let files: CodeModelFile[];
      let firstStage: number;
      try {
        const firstStart = performance.now();
        await run(
          [
            ...command,
            FIXTURE,
            '--out',
            outDir,
            '--repository-root',
            FIXTURE,
            ...SKIP_TOOLKITS,
          ],
          FIXTURE,
        );
        firstStage = performance.now() - firstStart;
        manifest = ParseManifest.parse(
          await Bun.file(
            join(outDir, 'code-model', 'csharp', 'manifest.json'),
          ).json(),
        );
        files = await Promise.all(
          manifest.artifacts.map(async ({ file }) =>
            CodeModelFile.parse(await Bun.file(join(outDir, file)).json()),
          ),
        );

        const cacheDir = join(outDir, 'cache');
        const cached = [
          ...command,
          FIXTURE,
          '--out',
          outDir,
          '--repository-root',
          FIXTURE,
          '--cache',
          cacheDir,
          ...SKIP_TOOLKITS,
        ];
        const filled = await run(cached, FIXTURE);
        expect<unknown>(filled.err).toContain('Cache: 0 of 6 model(s) reused');
        const reused = await run(cached, FIXTURE);
        expect<unknown>(reused.err).toContain('Cache: 6 of 6 model(s) reused');
        for (const { file } of manifest.artifacts) {
          expect<unknown>(
            CodeModelFile.parse(await Bun.file(join(outDir, file)).json()),
          ).toEqual(
            files[manifest.artifacts.findIndex((a) => a.file === file)],
          );
        }
      } finally {
        await rm(outDir, { recursive: true, force: true });
      }
      const buildStart = performance.now();
      const { model: built } = new SystemModelBuilder({
        namespaces: config,
      }).build(readMetadata(normalizeCode({ manifest, files })));
      const building = performance.now() - buildStart;

      const model = SystemModel.parse(await scanner.scan());
      expect<unknown>(await readdir(noesis.resolve('tmp'))).toEqual([]);

      console.log(
        `[e2e] fixture: first stage ${Math.round(firstStage)} ms, builder alone ${building.toFixed(1)} ms, ${files.length} artifacts, ${model.buildingBlocks.length} blocks, ${model.behaviors.length} behaviors`,
      );
      expect<unknown>(firstStage).toBeLessThan(FIRST_STAGE_BUDGET_MS);
      expect<unknown>(building).toBeLessThan(BUILD_BUDGET_MS);
      expect<unknown>(built.buildingBlocks).toEqual(model.buildingBlocks);
      expect<unknown>(built.relations).toEqual(
        model.relations.filter(({ kind }) => kind !== 'system_contains_unit'),
      );

      expect<unknown>(model.name).toBe('fixtures');
      expect<unknown>(manifest.artifacts.map((a) => a.id)).toEqual([
        'A:CSharpSyntax.LibraryWithoutBlocks',
        'A:CSharpSyntax.TransitiveLibrary',
        'A:CSharpSyntax.UnitWithoutModules',
        'A:CSharpSyntax.UnreferencedExecutable',
        'A:CSharpSyntax.OtherProject',
        'A:CSharpSyntax',
      ]);
      expect<unknown>(model.modules.map((m) => m.id)).toEqual(MODULES);
      const idsOf = (items: readonly { id: string }[]) =>
        items.map(({ id }) => id);
      expect<unknown>(idsOf(model.rules)).toEqual(SPECS.rules);
      expect<unknown>(idsOf(model.scenarios)).toEqual(SPECS.scenarios);
      expect<unknown>(idsOf(model.manualProcesses)).toEqual(
        SPECS.manualProcesses,
      );
      expect<unknown>(idsOf(model.actors)).toEqual(SPECS.actors);
      expect<unknown>(specRelationsOf(model)).toEqual(SPECS.relations);

      const block = (id: string) =>
        model.buildingBlocks.find((b) => b.id === id);
      expect<unknown>(
        block('building_block|Projection.Blocks.AggregateBlock'),
      ).toMatchObject({
        type: 'aggregate',
        definition: 'An aggregate with a *short* description.',
        source: { path: 'CSharpSyntax/Projection/Blocks/BlockKinds.cs' },
      });
      expect<unknown>(
        block('building_block|Projection.Blocks.ValueObjectInterfaceBlock'),
      ).toMatchObject({ type: 'value_object' });
      expect<unknown>(
        block('building_block|Projection.Blocks.EventInterfaceBlock'),
      ).toMatchObject({ type: 'event' });
      expect<unknown>(
        blocksUnder(model, 'Projection.Blocks').filter(
          ([, type]) => type === 'dto',
        ),
      ).toEqual(DTOS.blocks);
      for (const [id, expected] of Object.entries(DTOS.state))
        expect<unknown>(stateOf(model, id)).toEqual(expected);
      expect<unknown>(inputOf(model, DTOS.behavior)).toEqual(DTOS.input);
      expect<unknown>(outputOf(model, DTOS.behavior)).toEqual(DTOS.output);
      expect<unknown>(
        extendsOf(
          model,
          'building_block|Projection.Invocations.ImplementsTwoContracts',
        ),
      ).toEqual([
        'building_block|Projection.Invocations.FirstContract',
        'building_block|Projection.Invocations.SecondContract',
      ]);

      expect<unknown>(blocksUnder(model, 'Projection.Unions')).toEqual(
        UNIONS.blocks,
      );
      for (const [id, expected] of Object.entries(UNIONS.behaviors))
        expect<unknown>(invokedTargetsOf(model, id)).toEqual(expected.invokes);

      expect<unknown>(blocksUnder(model, 'Projection.Exclusions')).toEqual(
        EXCLUSIONS.blocks,
      );
      expect<unknown>(
        model.modules
          .map((m) => m.id)
          .filter((id) => `${id}.`.startsWith('module|Projection.Exclusions.')),
      ).toEqual(EXCLUSIONS.modules);
      expect<unknown>(
        model.behaviors
          .map((b) => b.id)
          .filter((id) => id.startsWith('behavior|Projection.Exclusions.')),
      ).toEqual(EXCLUSIONS.behaviors);
      for (const [id, state] of Object.entries(STATE)) {
        expect<unknown>([id, stateOf(model, id)]).toEqual([id, state]);
        expect<unknown>([id, copiedStateOf(model, id)]).toEqual([
          id,
          SOURCE_OF_TRUTH_FALSE[id] ?? [],
        ]);
      }
      expect<unknown>(workersHeldBy(model)).toEqual([]);

      expect<unknown>(blocksUnder(model, 'Projection.Delegates')).toEqual(
        DELEGATES.blocks,
      );
      expect<unknown>(
        model.behaviors
          .map((b) => b.id)
          .filter((id) => id.startsWith('behavior|Projection.Delegates.')),
      ).toEqual(DELEGATES.behaviors);

      for (const [id, layer] of Object.entries(LAYER_OF))
        expect<unknown>([id, layersHolding(model, id)]).toEqual([
          id,
          layer === null ? [] : [`layer|${layer}`],
        ]);
      expect<unknown>(
        model.layers.map((layer) => [layer.name, layer.source.path]),
      ).toEqual(LAYERS);

      expect<unknown>(
        model.libraries.map((library) => ({
          name: library.name,
          sourcePath: library.source.path,
          blocks: blocksOfLibrary(model, library.id),
        })),
      ).toEqual(
        LIBRARIES.map((library) => ({
          ...library,
          blocks: [...library.blocks].sort(byCodeUnit),
        })),
      );
      for (const [library, modules] of Object.entries(EMBEDDING_MODULES))
        expect<unknown>([library, modulesEmbedding(model, library)]).toEqual([
          library,
          [...modules].sort(byCodeUnit),
        ]);
      expect<unknown>(
        model.deployableUnits.map((unit) => ({
          name: unit.name,
          sourcePath: unit.source.path,
          modules: modulesOfUnit(model, unit.id),
        })),
      ).toEqual(
        UNITS.map((unit) => ({
          ...unit,
          modules: [...unit.modules].sort(byCodeUnit),
        })),
      );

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
      const reachedByAnyone = new Set<string>(
        model.relations
          .filter(({ kind }) => kind === 'behavior_invokes_behavior')
          .map(({ to }) => to),
      );
      for (const leaf of UNREACHED)
        expect<unknown>(reachedByAnyone.has(leaf)).toBe(false);
      expect<unknown>(model.behaviors.map((b) => b.name)).not.toContain(
        'ToString',
      );
      expect<unknown>(model.behaviors.map((b) => b.name)).not.toContain(
        'Equals',
      );
    },
    FIRST_STAGE_BUDGET_MS + BUILD_BUDGET_MS,
  );
});
