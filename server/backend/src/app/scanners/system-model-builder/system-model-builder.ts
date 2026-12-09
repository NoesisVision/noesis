import type { SystemModel } from '#backend/app/system-model/system-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { behaviorsOf } from './builders/behavior';
import type { BuildContext } from './builders/build-context';
import { buildingBlocksOf } from './builders/building-block';
import { containsRelationsOf } from './builders/contains-relation';
import { exposesRelationsOf } from './builders/exposes-relation';
import { extendsRelationsOf } from './builders/extends-relation';
import { invokesRelationsOf } from './builders/invokes-relation';
import { modulesOf } from './builders/module';
import {
  inputRelationsOf,
  outputRelationsOf,
} from './builders/signature-relation';
import { stateRelationsOf } from './builders/state-relation';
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

    return {
      model: {
        modules: [...modules].sort(byId),
        buildingBlocks: [...buildingBlocks.records].sort(byId),
        behaviors: [...behaviors.records].sort(byId),
        rules: [],
        scenarios: [],
        actors: [],
        manualProcesses: [],
        relations: [
          ...containsRelationsOf(modules, buildingBlocks),
          ...extendsRelationsOf(buildingBlocks, context),
          ...stateRelationsOf(buildingBlocks, context),
          ...exposesRelationsOf(behaviors),
          ...inputRelationsOf(behaviors, buildingBlocks, context),
          ...outputRelationsOf(behaviors, buildingBlocks),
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
