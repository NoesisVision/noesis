import type { BuildingBlockKind } from '#backend/app/system-model/system-model.ts';
import {
  DOMAIN_CORE_NAME,
  type Hexagon,
  type PlacedBlock,
} from './architecture-outline.ts';

export interface TypeRing {
  ring: 'Application' | typeof DOMAIN_CORE_NAME | 'Driven ports';
  types: { pattern: BuildingBlockKind; count: number }[];
}

const RINGS = [
  ['Application', (hexagon) => hexagon.applicationServices],
  [DOMAIN_CORE_NAME, (hexagon) => hexagon.domainCore],
  ['Driven ports', (hexagon) => hexagon.drivenPorts],
] as const satisfies readonly [
  TypeRing['ring'],
  (hexagon: Hexagon) => PlacedBlock[],
][];

export function buildingBlockTypesOf(hexagons: Hexagon[]): TypeRing[] {
  return RINGS.map(([ring, elementsIn]) => {
    const counts = new Map<BuildingBlockKind, number>();
    for (const { pattern } of hexagons.flatMap(elementsIn))
      if (pattern !== null) counts.set(pattern, (counts.get(pattern) ?? 0) + 1);
    return {
      ring,
      types: [...counts].map(([pattern, count]) => ({ pattern, count })),
    };
  }).filter(({ types }) => types.length > 0);
}

export function withoutTypes(
  hexagons: Hexagon[],
  hidden: ReadonlySet<string>,
): Hexagon[] {
  if (hidden.size === 0) return hexagons;
  const shown = (element: PlacedBlock) =>
    element.pattern === null || !hidden.has(element.pattern);
  return hexagons.map((hexagon) => ({
    ...hexagon,
    applicationServices: hexagon.applicationServices.filter(shown),
    domainCore: hexagon.domainCore.filter(shown),
    drivenPorts: hexagon.drivenPorts.filter(shown),
  }));
}
