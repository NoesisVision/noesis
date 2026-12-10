import type { SystemModel } from '#backend/app/system-model/system-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { blocksByArtifactOf } from './builders/artifact';
import {
  libraryRelationsOf,
  unitRelationsOf,
} from './builders/artifact-relation';
import { behaviorsOf } from './builders/behavior';
import type { BuildContext } from './builders/build-context';
import { buildingBlocksOf } from './builders/building-block';
import { containsRelationsOf } from './builders/contains-relation';
import { deployableUnitsOf } from './builders/deployable-unit';
import { exposesRelationsOf } from './builders/exposes-relation';
import { extendsRelationsOf } from './builders/extends-relation';
import { invokesRelationsOf } from './builders/invokes-relation';
import { layersOf } from './builders/layer';
import { layerRelationsOf } from './builders/layer-relation';
import { librariesOf } from './builders/library';
import { memberRelationsOf } from './builders/member-relation';
import { modulesOf } from './builders/module';
import {
  inputRelationsOf,
  outputRelationsOf,
} from './builders/signature-relation';
import { CodeIndex } from './code/code-index';
import { profileFor } from './languages/registry';
import { type BuildDiagnostic, Diagnostics } from './shared/diagnostics';
import { byId } from './shared/ordering';
import { byRelation } from './shared/relation-order';
import type { SystemModelConfig } from './shared/system-model-config';

type BuiltModel = Pick<
  SystemModel,
  | 'modules'
  | 'buildingBlocks'
  | 'behaviors'
  | 'rules'
  | 'scenarios'
  | 'actors'
  | 'manualProcesses'
  | 'deployableUnits'
  | 'libraries'
  | 'layers'
  | 'relations'
>;

export interface SystemModelBuildResult {
  readonly model: BuiltModel;
  readonly diagnostics: readonly BuildDiagnostic[];
}

export class SystemModelBuilder {
  private readonly config: SystemModelConfig;

  constructor(config: SystemModelConfig) {
    this.config = config;
  }

  build(parsed: ParsedCode): SystemModelBuildResult {
    const context = contextOf(parsed, this.config);

    const buildingBlocks = buildingBlocksOf(context);
    const behaviors = behaviorsOf(buildingBlocks, context);
    const modules = modulesOf(buildingBlocks, context);
    const layers = layersOf(buildingBlocks, context);
    const blocksByArtifact = blocksByArtifactOf(buildingBlocks, context);
    const libraries = librariesOf(blocksByArtifact, context);
    const deployableUnits = deployableUnitsOf(blocksByArtifact, context);

    return {
      model: {
        modules: [...modules].sort(byId),
        buildingBlocks: [...buildingBlocks.records].sort(byId),
        behaviors: [...behaviors.records].sort(byId),
        rules: [],
        scenarios: [],
        actors: [],
        manualProcesses: [],
        deployableUnits: [...deployableUnits.records].sort(byId),
        libraries: [...libraries.records].sort(byId),
        layers: [...layers.records].sort(byId),
        relations: [
          ...containsRelationsOf(modules, buildingBlocks),
          ...layerRelationsOf(layers),
          ...libraryRelationsOf(libraries),
          ...unitRelationsOf(deployableUnits),
          ...extendsRelationsOf(buildingBlocks, context),
          ...memberRelationsOf(buildingBlocks, context),
          ...exposesRelationsOf(behaviors),
          ...inputRelationsOf(behaviors, buildingBlocks, context),
          ...outputRelationsOf(behaviors, buildingBlocks, context),
          ...invokesRelationsOf(behaviors, context),
        ].sort(byRelation),
      },
      diagnostics: context.diagnostics.all,
    };
  }
}

function contextOf(
  { manifest, files }: ParsedCode,
  config: SystemModelConfig,
): BuildContext {
  const profile = profileFor(manifest.language);
  const code = new CodeIndex(manifest, files);
  return {
    code,
    profile,
    config,
    diagnostics: new Diagnostics(),
  };
}
