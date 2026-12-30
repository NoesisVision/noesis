import type { SystemModel } from '#backend/app/system-model/system-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { actorsOf } from './builders/actor';
import { blocksByArtifactOf } from './builders/artifact';
import {
  embedsRelationsOf,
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
import { manualProcessesOf } from './builders/manual-process';
import { memberRelationsOf } from './builders/member-relation';
import { modulesOf } from './builders/module';
import { rulesOf } from './builders/rule';
import { scenariosOf } from './builders/scenario';
import {
  inputRelationsOf,
  outputRelationsOf,
} from './builders/signature-relation';
import { SpecBehaviors } from './builders/spec-behavior';
import {
  governsRelationsOf,
  illustratesRelationsOf,
  invokedBySpecsRelationsOf,
} from './builders/spec-relation';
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
    const specBehaviors = new SpecBehaviors(behaviors, context);
    const rules = rulesOf(specBehaviors, context);
    const manualProcesses = manualProcessesOf(context);
    const actors = actorsOf(context);
    const scenarios = scenariosOf(
      { rules, manualProcesses, actors },
      specBehaviors,
      context,
    );

    return {
      model: {
        modules: [...modules].sort(byId),
        buildingBlocks: [...buildingBlocks.records].sort(byId),
        behaviors: [...behaviors.records].sort(byId),
        rules: [...rules.records].sort(byId),
        scenarios: [...scenarios.records].sort(byId),
        actors: [...actors.records].sort(byId),
        manualProcesses: [...manualProcesses.records].sort(byId),
        deployableUnits: [...deployableUnits.records].sort(byId),
        libraries: [...libraries.records].sort(byId),
        layers: [...layers.records].sort(byId),
        relations: [
          ...containsRelationsOf(modules, buildingBlocks),
          ...layerRelationsOf(layers),
          ...libraryRelationsOf(libraries),
          ...unitRelationsOf(deployableUnits),
          ...embedsRelationsOf(libraries, blocksByArtifact, context),
          ...extendsRelationsOf(buildingBlocks, context),
          ...memberRelationsOf(buildingBlocks, context),
          ...exposesRelationsOf(behaviors),
          ...inputRelationsOf(behaviors, buildingBlocks, context),
          ...outputRelationsOf(behaviors, buildingBlocks, context),
          ...invokesRelationsOf(behaviors, context),
          ...governsRelationsOf(rules),
          ...illustratesRelationsOf(scenarios),
          ...invokedBySpecsRelationsOf(scenarios),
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
