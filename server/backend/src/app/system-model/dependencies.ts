import { z } from 'zod';
import { BuildingBlockId, ModuleId } from '#backend/app/element-id';
import { relationKeyOf } from './relation-key';
import type { SystemModel } from './system-model';

/*
 * What depends on what: relations no scan finds in the code, worked out from
 * the ones it does each time they are asked for, and never stored. They are
 * no member of the model's `Relation` union, so a design cannot write one by
 * hand: a dependency changes only when what it follows from changes.
 */

const Via = z
  .array(z.string())
  .min(1)
  .describe(
    "The keys of what the dependency follows from, each as 'kind|from|to', or 'kind|from|#name' for a named slot (a piece of state, an input, an output): the 'has_state', 'behavior_invokes_behavior', 'has_input', 'has_output' and 'extends' relations of a building block's, the building-block dependencies of a module's.",
  );

export const BuildingBlockDependsOnBuildingBlock = z
  .strictObject({
    kind: z.literal('building_block_depends_on_building_block'),
    from: BuildingBlockId,
    to: BuildingBlockId,
    via: Via,
  })
  .describe(
    "Building block `from` depends on building block `to`: it holds state typed by `to` ('has_state'), one of its behaviors calls one of `to`'s ('behavior_invokes_behavior'), takes `to` as an input ('has_input') or gives it back ('has_output'), or it extends or implements `to` ('extends'). A type that is a primitive gives none; only a direct 'extends' counts. Never from a building block to itself.",
  );
export type BuildingBlockDependsOnBuildingBlock = z.infer<
  typeof BuildingBlockDependsOnBuildingBlock
>;

export const ModuleDependsOnModule = z
  .strictObject({
    kind: z.literal('module_depends_on_module'),
    from: ModuleId,
    to: ModuleId,
    via: Via,
  })
  .describe(
    'Module `from` depends on module `to`: a building block inside `from`, at any depth, depends on a building block inside `to`, at any depth, and neither module contains the other.',
  );
export type ModuleDependsOnModule = z.infer<typeof ModuleDependsOnModule>;

export const Dependency = z
  .discriminatedUnion('kind', [
    BuildingBlockDependsOnBuildingBlock,
    ModuleDependsOnModule,
  ])
  .describe(
    'A dependency inferred from the model: one for each ordered pair of elements, whatever it follows from, listed in `via`. A → B and B → A are two dependencies.',
  );
export type Dependency = z.infer<typeof Dependency>;

/**
 * Gathers the evidence of each ordered pair, in the order the pairs are
 * first found: one dependency for each, however much it follows from.
 */
class Gathered<From extends string, To extends string> {
  private readonly pairs = new Map<
    string,
    { from: From; to: To; via: Set<string> }
  >();

  add(from: From, to: To, evidence: string): void {
    const key = `${from}|${to}`;
    const pair = this.pairs.get(key) ?? { from, to, via: new Set<string>() };
    pair.via.add(evidence);
    this.pairs.set(key, pair);
  }

  list(): { from: From; to: To; via: string[] }[] {
    return [...this.pairs.values()].map(({ from, to, via }) => ({
      from,
      to,
      via: [...via],
    }));
  }
}

/**
 * The model's dependencies: building blocks first, then the modules they
 * give.
 *
 * Building block A depends on building block B when A holds state typed by
 * B, a behavior A exposes calls a behavior B exposes, takes B as an input or
 * gives B back, or A extends or implements B. Module A depends on
 * module B when a building block inside A, at any depth, depends on one
 * inside B, at any depth, and neither module contains the other: one
 * building-block dependency gives a module dependency at each level where
 * the two module trees part.
 */
export function dependenciesOf(model: SystemModel): Dependency[] {
  const buildingBlocks = new Set<string>(
    model.buildingBlocks.map(({ id }) => id),
  );
  const buildingBlockOfBehavior = new Map<string, BuildingBlockId>();
  const moduleOfBuildingBlock = new Map<string, ModuleId>();
  const parentOf = new Map<string, ModuleId>();
  for (const relation of model.relations) {
    if (relation.kind === 'exposes')
      buildingBlockOfBehavior.set(relation.to, relation.from);
    else if (relation.kind === 'module_contains_block')
      moduleOfBuildingBlock.set(relation.to, relation.from);
    else if (relation.kind === 'module_contains_module')
      parentOf.set(relation.to, relation.from);
  }

  const betweenBuildingBlocks = new Gathered<
    BuildingBlockId,
    BuildingBlockId
  >();
  for (const relation of model.relations) {
    let from: BuildingBlockId | undefined;
    let to: BuildingBlockId | undefined;
    // A slot typed by a primitive types no building block, and gives no
    // dependency; nor does a building block the model does not list.
    const listed = (id: string) =>
      buildingBlocks.has(id) ? (id as BuildingBlockId) : undefined;
    if (relation.kind === 'has_state' || relation.kind === 'extends') {
      from = relation.from;
      to = listed(relation.to);
    } else if (
      relation.kind === 'has_input' ||
      relation.kind === 'has_output'
    ) {
      from = buildingBlockOfBehavior.get(relation.from);
      to = listed(relation.to);
    } else if (relation.kind === 'behavior_invokes_behavior') {
      from = buildingBlockOfBehavior.get(relation.from);
      to = buildingBlockOfBehavior.get(relation.to);
    }
    if (from === undefined || to === undefined || from === to) continue;
    betweenBuildingBlocks.add(from, to, relationKeyOf(relation));
  }
  const buildingBlockDependencies: BuildingBlockDependsOnBuildingBlock[] =
    betweenBuildingBlocks.list().map((pair) => ({
      kind: 'building_block_depends_on_building_block',
      ...pair,
    }));

  /** The modules round a building block, from its own module out to the top. */
  const modulesRound = (id: string): ModuleId[] => {
    const chain: ModuleId[] = [];
    const seen = new Set<string>();
    for (
      let at = moduleOfBuildingBlock.get(id);
      at !== undefined && !seen.has(at);
      at = parentOf.get(at)
    ) {
      seen.add(at);
      chain.push(at);
    }
    return chain;
  };
  const betweenModules = new Gathered<ModuleId, ModuleId>();
  for (const dependency of buildingBlockDependencies) {
    const fromChain = modulesRound(dependency.from);
    const toChain = modulesRound(dependency.to);
    const evidence = relationKeyOf(dependency);
    // A module in both chains holds both ends: it, and every module round
    // it, contains the other end, so neither depends on the other.
    for (const from of fromChain) {
      if (toChain.includes(from)) continue;
      for (const to of toChain)
        if (!fromChain.includes(to)) betweenModules.add(from, to, evidence);
    }
  }
  const moduleDependencies: ModuleDependsOnModule[] = betweenModules
    .list()
    .map((pair) => ({ kind: 'module_depends_on_module', ...pair }));

  return [...buildingBlockDependencies, ...moduleDependencies];
}
