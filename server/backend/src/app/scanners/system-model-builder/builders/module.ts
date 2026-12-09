import { posix } from 'node:path';
import { ElementId, ModuleId } from '#backend/app/element-id';
import type {
  ScannedDomainModule,
  SourceLocation,
} from '#backend/app/system-model/system-model';
import { namespaceName } from '../code/code-index';
import { moduleIdOf } from '../shared/module-id';
import { toSourceLocation } from '../shared/source-location';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';

export function modulesOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): readonly ScannedDomainModule[] {
  const declaredAt = namespaceLocations(context);
  const modules = new Map<ModuleId, ScannedDomainModule>();
  for (const block of blocks.records) {
    const path = modulePathOf(ModuleId.containing(block.id));
    path.forEach((id, depth) => {
      if (modules.has(id)) return;
      modules.set(id, {
        id,
        name: ElementId.nameOf(id),
        definition: null,
        source:
          declaredAt.get(id) ??
          directoryAbove(block.source, path.length - 1 - depth),
      });
    });
  }
  return [...modules.values()];
}

function namespaceLocations(
  context: BuildContext,
): Map<ModuleId, SourceLocation> {
  const locations = new Map<ModuleId, SourceLocation>();
  for (const node of context.code.namespaces()) {
    const name = namespaceName(node.id);
    const path =
      name === null ? null : context.config.namespaces.modulePathOf(name);
    const [location] = node.locations;
    if (path === null || location === undefined) continue;
    const id = moduleIdOf(path);
    if (!locations.has(id)) locations.set(id, toSourceLocation(location));
  }
  return locations;
}

function modulePathOf(leaf: ModuleId): ModuleId[] {
  const path: ModuleId[] = [];
  for (
    let id: ModuleId | null = leaf;
    id !== null;
    id = ModuleId.parentOf(id)
  ) {
    path.unshift(id);
  }
  return path;
}

function directoryAbove(
  blockSource: SourceLocation,
  levels: number,
): SourceLocation {
  let dir = posix.dirname(blockSource.path);
  for (let i = 0; i < levels; i++) dir = posix.dirname(dir);
  return { path: dir, startLine: null, endLine: null };
}
