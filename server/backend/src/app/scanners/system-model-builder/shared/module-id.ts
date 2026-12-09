import { ModuleId } from '#backend/app/element-id';

export function moduleIdOf(path: readonly string[]): ModuleId {
  const [root, ...rest] = path;
  if (root === undefined) throw new Error('A module path is never empty.');
  return rest.reduce<ModuleId>(
    (parent, name) => ModuleId.within(parent, name),
    ModuleId.root(root),
  );
}
