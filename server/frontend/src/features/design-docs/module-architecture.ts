import type {
  ArchitectureOutline,
  PlacedElement,
} from './architecture-outline.ts';
import type { OutlineChange } from './ui/model-tree/model-outline.ts';

export function withChanges(
  outline: ArchitectureOutline,
  changes: ReadonlyMap<string, OutlineChange>,
): ArchitectureOutline {
  const changed = <Element extends PlacedElement>(element: Element) => ({
    ...element,
    change: changes.get(element.id) ?? 'unchanged',
  });
  return {
    ...outline,
    hexagons: outline.hexagons.map((hexagon) => ({
      ...hexagon,
      module: { ...hexagon.module, change: changes.get(hexagon.module.id) },
      drivingPorts: hexagon.drivingPorts.map((port) => ({
        ...port,
        behavior: changed(port.behavior),
      })),
      applicationServices: hexagon.applicationServices.map(changed),
      domainCore: hexagon.domainCore.map(changed),
      drivenPorts: hexagon.drivenPorts.map(changed),
      exposed: hexagon.exposed.map(changed),
    })),
  };
}
