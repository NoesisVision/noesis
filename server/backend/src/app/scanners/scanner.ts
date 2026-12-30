import type { Clock } from '#backend/app/clock';
import { SystemId } from '#backend/app/element-id';
import { normalizeCode } from '#backend/app/scanners/code-normalizer/code-normalizer';
import type {
  CodeParser,
  ParsedCode,
} from '#backend/app/scanners/code-parsers/code-parser';
import { readMetadata } from '#backend/app/scanners/metadata-reader/metadata-reader';
import { byRelation } from '#backend/app/scanners/system-model-builder/shared/relation-order';
import { artifactLocation } from '#backend/app/scanners/system-model-builder/shared/source-location';
import type { SystemModelBuildResult } from '#backend/app/scanners/system-model-builder/system-model-builder';
import type { SystemModelBuilder } from '#backend/app/scanners/system-model-builder/system-model-builder';
import type {
  Relation,
  ScannedDeployableUnit,
  ScannedSystem,
  SystemModel,
} from '#backend/app/system-model/system-model';
import { SystemModelId } from '#backend/app/system-model/system-model-id';
import type { ScanLog } from './scan-log';
import type { SourceRepository } from './source-repository';

interface ScannerDeps {
  readonly parser: CodeParser;
  readonly builder: SystemModelBuilder;
  readonly repository: SourceRepository;
  readonly clock: Clock;
  readonly log: ScanLog;
}

export class Scanner {
  private readonly parser: CodeParser;
  private readonly builder: SystemModelBuilder;
  private readonly repository: SourceRepository;
  private readonly clock: Clock;
  private readonly log: ScanLog;

  constructor({ parser, builder, repository, clock, log }: ScannerDeps) {
    this.parser = parser;
    this.builder = builder;
    this.repository = repository;
    this.clock = clock;
    this.log = log;
  }

  async scan(): Promise<SystemModel> {
    const id = SystemModelId.mint();
    const scannedAt = this.clock.now();
    const commit = await this.repository.headCommit();
    const parsed = await timed(() => this.parser.parse());
    const normalized = await timed(async () => normalizeCode(parsed.result));
    const annotated = await timed(async () => readMetadata(normalized.result));
    const built = await timed(async () => this.builder.build(annotated.result));
    this.report(parsed, normalized, annotated, built);
    const { model } = built.result;
    const system = systemNamed(this.repository.name);
    return {
      id,
      name: this.repository.name,
      scanned_at: scannedAt,
      commit,
      systems: [system],
      problems: [],
      decisions: [],
      deploymentContainers: [],
      ...model,
      relations: [
        ...model.relations,
        ...unitsOf(system, model.deployableUnits),
      ].sort(byRelation),
    };
  }

  private report(
    parsed: Timed<ParsedCode>,
    normalized: Timed<ParsedCode>,
    annotated: Timed<ParsedCode>,
    built: Timed<SystemModelBuildResult>,
  ): void {
    const { manifest, files } = parsed.result;
    const { model, diagnostics } = built.result;
    this.log.buildDiagnostics(diagnostics);
    this.log.scanned({
      name: this.repository.name,
      language: manifest.language,
      artifacts: files.length,
      parseMs: parsed.ms,
      normalizeMs: normalized.ms,
      metadataMs: annotated.ms,
      blocks: model.buildingBlocks.length,
      behaviors: model.behaviors.length,
      buildMs: built.ms,
    });
  }
}

function systemNamed(name: string): ScannedSystem {
  return {
    id: SystemId.of(name),
    name,
    definition: null,
    source: artifactLocation(''),
  };
}

function unitsOf(
  system: ScannedSystem,
  units: readonly ScannedDeployableUnit[],
): Relation[] {
  return units.map(({ id }) => ({
    kind: 'system_contains_unit',
    from: system.id,
    to: id,
  }));
}

interface Timed<T> {
  readonly result: T;
  readonly ms: number;
}

async function timed<T>(step: () => Promise<T>): Promise<Timed<T>> {
  const started = performance.now();
  const result = await step();
  return { result, ms: Math.round(performance.now() - started) };
}
