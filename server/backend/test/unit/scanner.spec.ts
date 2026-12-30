import { describe, expect, it } from 'bun:test';
import { DeployableUnitId, LayerId, LibraryId } from '#backend/app/element-id';
import type {
  Language,
  ParseManifest,
} from '#backend/app/scanners/code-parsers/code-model';
import type {
  CodeParser,
  ParsedCode,
} from '#backend/app/scanners/code-parsers/code-parser';
import type { ScanLog, ScanSummary } from '#backend/app/scanners/scan-log';
import { Scanner } from '#backend/app/scanners/scanner';
import { NamespaceConfig } from '#backend/app/scanners/system-model-builder/shared/namespace-config';
import {
  type SystemModelBuildResult,
  SystemModelBuilder,
} from '#backend/app/scanners/system-model-builder/system-model-builder';
import { SystemModel } from '#backend/app/system-model/system-model';
import { SystemModelId } from '#backend/app/system-model/system-model-id';
import { fixedClock } from '../support/fixed-clock';
import { NOW } from './test-noesis';

const manifestIn = (language: Language): ParseManifest => ({
  schemaVersion: 1,
  generator: { name: 'spec', version: '0' },
  language,
  repository: { name: 'shop', revision: 'none' },
  root: '',
  artifacts: [],
  diagnostics: [],
});

const parserOf = (language: Language): CodeParser => ({
  parse: () => Promise.resolve({ manifest: manifestIn(language), files: [] }),
});

const SALES = { path: 'src/Sales', startLine: null, endLine: null };
const element = <Id extends string>(id: Id, name: string) => ({
  id,
  name,
  definition: null,
  source: SALES,
});

class FindingBuilder extends SystemModelBuilder {
  override build(parsed: ParsedCode): SystemModelBuildResult {
    const { model, diagnostics } = super.build(parsed);
    return {
      diagnostics,
      model: {
        ...model,
        layers: [element(LayerId.of('Domain'), 'Domain')],
        libraries: [element(LibraryId.of('Sales kit'), 'Sales kit')],
        deployableUnits: [element(DeployableUnitId.of('Shop'), 'Shop')],
      },
    };
  }
}

const recordingLog = () => {
  const summaries: ScanSummary[] = [];
  const log: ScanLog = {
    buildDiagnostics: () => {},
    scanned: (summary) => summaries.push(summary),
  };
  return { log, summaries };
};

const CONFIG = { namespaces: NamespaceConfig.of({}) };

const scannerWith = (
  parser: CodeParser,
  log: ScanLog = recordingLog().log,
  builder: SystemModelBuilder = new SystemModelBuilder(CONFIG),
) =>
  new Scanner({
    parser,
    builder,
    repository: { name: 'shop', headCommit: () => Promise.resolve('7ba8217') },
    clock: fixedClock(NOW),
    log,
  });

describe('Scanner', () => {
  it('stamps the model the builder made with a fresh id, the repository and the time', async () => {
    const model = SystemModel.parse(await scannerWith(parserOf('java')).scan());

    expect<unknown>(SystemModelId.safeParse(model.id).success).toBe(true);
    expect<unknown>(model).toMatchObject({
      name: 'shop',
      scanned_at: NOW,
      commit: '7ba8217',
      modules: [],
      buildingBlocks: [],
      behaviors: [],
    });
  });

  it('hands on the layers, libraries and deployable units the builder made, and writes no deployment container', async () => {
    const scanner = scannerWith(
      parserOf('csharp'),
      recordingLog().log,
      new FindingBuilder(CONFIG),
    );

    const model = SystemModel.parse(await scanner.scan());

    expect<unknown>(model.layers).toEqual([element('layer|Domain', 'Domain')]);
    expect<unknown>(model.libraries).toEqual([
      element('library|Sales kit', 'Sales kit'),
    ]);
    expect<unknown>(model.deployableUnits).toEqual([
      element('deployable_unit|Shop', 'Shop'),
    ]);
    expect<unknown>(model.deploymentContainers).toEqual([]);
  });

  it('finds one system, named as the repository, with every deployable unit in it', async () => {
    const model = SystemModel.parse(
      await scannerWith(
        parserOf('csharp'),
        recordingLog().log,
        new FindingBuilder(CONFIG),
      ).scan(),
    );

    expect<unknown>(model.systems).toEqual([
      {
        ...element('system|shop', 'shop'),
        source: { path: '.', startLine: null, endLine: null },
      },
    ]);
    expect<unknown>(model.relations).toEqual([
      {
        kind: 'system_contains_unit',
        from: 'system|shop',
        to: 'deployable_unit|Shop',
      },
    ]);
  });

  it('finds no problem and no decision: the code holds none', async () => {
    const model = await scannerWith(parserOf('java')).scan();

    expect<unknown>(model.problems).toEqual([]);
    expect<unknown>(model.decisions).toEqual([]);
  });

  it('reports what it scanned to the log', async () => {
    const { log, summaries } = recordingLog();

    await scannerWith(parserOf('csharp'), log).scan();

    expect<unknown>(summaries).toEqual([
      expect.objectContaining({
        name: 'shop',
        language: 'csharp',
        artifacts: 0,
        blocks: 0,
        behaviors: 0,
      }),
    ]);
  });

  it('refuses a code model in a language the builder has no profile for', async () => {
    await expect<unknown>(
      scannerWith(parserOf('typescript')).scan(),
    ).rejects.toThrow('no language profile for typescript');
  });

  it('fails with the parser and logs no scan', async () => {
    const { log, summaries } = recordingLog();
    const failing: CodeParser = {
      parse: () => Promise.reject(new Error('noesis-parse-csharp: not found')),
    };

    await expect<unknown>(scannerWith(failing, log).scan()).rejects.toThrow(
      'noesis-parse-csharp: not found',
    );
    expect<unknown>(summaries).toEqual([]);
  });
});
