import type { ArchitectureOutline, Hexagon } from './architecture-outline.ts';

const pathOf = (id: string) => id.slice(id.indexOf('|') + 1);

export function moduleArchitectureOf(
  outline: ArchitectureOutline,
  moduleId: string,
): ArchitectureOutline {
  const path = pathOf(moduleId);
  const within = (id: string) => {
    const at = pathOf(id);
    return at === path || at.startsWith(`${path}.`);
  };
  const hexagons: Hexagon[] = outline.hexagons.filter(({ module }) =>
    within(module.id),
  );
  return {
    hexagons,
    unplaced: [],
    checks: outline.checks.filter(({ elementIds }) => elementIds.some(within)),
    needsAtPorts: outline.needsAtPorts.filter(({ ports }) =>
      ports.some(within),
    ),
  };
}
