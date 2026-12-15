import type { Dependency } from '#backend/app/system-model/dependencies';

/*
 * What every dependency tool tells an agent, in one place, so the two
 * tools say it alike.
 */

/** What a dependency is, as the rules the backend follows state it. */
export const DEPENDENCY_RULES =
  "Building block A depends on building block B when A holds state typed by B ('has_state'), a behavior A exposes calls a behavior B exposes ('behavior_invokes_behavior'), takes B as an input ('has_input') or gives B back ('has_output'), or A extends or implements B ('extends', direct only). Module A depends on module B when a building block inside A, at any depth, depends on one inside B, at any depth, and neither module contains the other. Each dependency's `via` lists the keys of what it follows from. Dependencies are worked out from the model each time; no design writes one.";

/** How many of each kind, in words. */
export function countsOf(dependencies: readonly Dependency[]): string {
  const modules = dependencies.filter(
    ({ kind }) => kind === 'module_depends_on_module',
  ).length;
  const buildingBlocks = dependencies.length - modules;
  return `${buildingBlocks} between building blocks, ${modules} between modules`;
}

/** A dependency as `from → to`, each by its path. */
export const pairOf = ({ from, to }: Dependency): string =>
  `${pathOf(from)} → ${pathOf(to)}`;

const pathOf = (id: string) => id.slice(id.indexOf('|') + 1);
