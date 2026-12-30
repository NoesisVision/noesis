import {
  BARE_ROW,
  type OutlineNode,
  patternLabelOf,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { kindOf, nameOf } from '#/shared/model/element-id.ts';
import type { ElementId } from '#backend/app/element-id.ts';
import {
  type ArchitectureCheck,
  type ArchitectureOutline,
  CHECK_LEVEL_META,
  placedById,
} from './architecture-outline.ts';

const CHECKS_PATH = 'checks';

export const checkPath = (check: ArchitectureCheck) =>
  `${CHECKS_PATH}/check:${check.id}`;

export function architectureTreeOf(
  outline: ArchitectureOutline,
): OutlineNode[] {
  const placed = placedById(outline);
  const modules = new Map<ElementId, string>(
    outline.hexagons.map(({ module }) => [module.id, module.name]),
  );
  const nodes: OutlineNode[] = [];
  const elementRow = (id: ElementId, under: string) => {
    const element = placed.get(id);
    const pattern = element?.pattern ?? null;
    nodes.push({
      path: `${under}/${id}`,
      parentPath: under,
      elementId: id,
      kind: kindOf(id),
      name: element?.name ?? modules.get(id) ?? nameOf(id),
      depth: 2,
      change: element?.change ?? 'unchanged',
      pattern,
      patternLabel: patternLabelOf(pattern),
      hasDiagram: false,
    });
  };

  nodes.push({
    ...BARE_ROW,
    path: CHECKS_PATH,
    parentPath: null,
    kind: 'group',
    name: 'Checks',
  });
  for (const check of outline.checks) {
    const path = checkPath(check);
    nodes.push({
      ...BARE_ROW,
      path,
      parentPath: CHECKS_PATH,
      kind: 'check',
      name: check.title,
      depth: 1,
      pattern: check.level,
      patternLabel: CHECK_LEVEL_META[check.level].label,
    });
    for (const id of check.elementIds) elementRow(id, path);
  }
  return nodes;
}

export function defaultArchitectureExpansion(
  outline: ArchitectureOutline,
): Set<string> {
  return new Set([
    CHECKS_PATH,
    ...outline.checks.filter(({ level }) => level !== 'pass').map(checkPath),
  ]);
}
