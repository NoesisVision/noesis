import type { Point } from '#/shared/ui/diagram-canvas/geometry.ts';
import {
  ARCHITECTURE_KIND_META,
  type ArchitectureKind,
  type Hexagon,
  type PlacedElement,
} from '../../architecture-outline.ts';
import type { OutlineChange } from '../model-tree/model-outline.ts';

type LaidOutKind = ArchitectureKind;

export interface LaidOutNode {
  id: string;
  kind: LaidOutKind;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  element: PlacedElement | null;
  selects: string;
  cut?: number;
  captions?: Caption[];
  change?: OutlineChange;
}

export interface Caption {
  text: string;
  x: number;
  y: number;
  width: number;
}

export interface LaidOutEdge {
  id: string;
  source: string;
  target: string;
  kind: 'drives' | 'adapts' | 'implements';
  lane?: { from: Point; to: Point; x: number };
}

export interface ArchitectureLayout {
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  width: number;
  height: number;
}

const actorId = (moduleId: string, actor: string) =>
  `actor:${moduleId}:${actor}`;
export const callerId = (portId: string) => `caller:${portId}`;
export const adapterInId = (portId: string) => `in:${portId}`;
export const adapterOutId = (portId: string) => `out:${portId}`;
export const hexagonId = (moduleId: string) => `hexagon:${moduleId}`;
export const coreId = (moduleId: string) => `core:${moduleId}`;

export interface Driver {
  id: string;
  label: string;
  ports: string[];
  known: boolean;
}

export function driversOf({ module, drivingPorts }: Hexagon): Driver[] {
  const drivers: Driver[] = [];
  for (const { behavior, actors, callerKnown } of drivingPorts) {
    if (!callerKnown)
      drivers.push({
        id: callerId(behavior.id),
        label: labelOf('caller'),
        ports: [behavior.id],
        known: false,
      });
    for (const actor of actors) {
      const id = actorId(module.id, actor);
      const driver = drivers.find((known) => known.id === id);
      if (driver) driver.ports.push(behavior.id);
      else
        drivers.push({ id, label: actor, ports: [behavior.id], known: true });
    }
  }
  return drivers;
}

export const octagonPoints = (width: number, height: number, cut: number) =>
  [
    [cut, 0],
    [width - cut, 0],
    [width, cut],
    [width, height - cut],
    [width - cut, height],
    [cut, height],
    [0, height - cut],
    [0, cut],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');

export function labelOf(kind: LaidOutKind): string {
  return ARCHITECTURE_KIND_META[kind].label ?? '';
}
