import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { DRIVEN_PORTS } from '#/shared/model/building-block-kinds.ts';
import type { DesignedNeedInput } from '#backend/app/design-docs/design-doc.ts';
import type {
  BehaviorId,
  BuildingBlockId,
  ElementId,
  ModuleId,
} from '#backend/app/element-id.ts';
import type {
  BuildingBlockKind,
  RuleKind,
} from '#backend/app/system-model/system-model.ts';

export interface ArchitectureOutline {
  hexagons: Hexagon[];
  unplaced: PlacedElement[];
  checks: ArchitectureCheck[];
  needsAtPorts: { need: DesignedNeedInput; ports: BehaviorId[] }[];
}

export interface Hexagon {
  module: { id: ModuleId; name: string; change?: OutlineChange };
  drivingPorts: DrivingPort[];
  applicationServices: PlacedBlock[];
  domainCore: PlacedBlock[];
  drivenPorts: PlacedBlock[];
  exposed: PlacedBehavior[];
}

interface DrivingPort {
  behavior: PlacedBehavior;
  service: BuildingBlockId;
  actors: string[];
  callerKnown: boolean;
}

export interface PlacedElement<
  Id extends BuildingBlockId | BehaviorId = BuildingBlockId | BehaviorId,
> {
  id: Id;
  name: string;
  pattern: BuildingBlockKind | null;
  change: OutlineChange;
  uses: BuildingBlockId[];
  rules: PlacedRule[];
}

export type PlacedBlock = PlacedElement<BuildingBlockId>;
export type PlacedBehavior = PlacedElement<BehaviorId>;

export interface PlacedRule {
  id: string;
  name: string;
  kind: RuleKind | null;
  needs: string[];
}

export interface ArchitectureCheck {
  id: string;
  level: 'warning' | 'note' | 'pass';
  title: string;
  text: string;
  elementIds: ElementId[];
}

export const CHECK_LEVEL_META: Record<
  ArchitectureCheck['level'],
  { label: string; color: string; elements: string }
> = {
  warning: { label: 'Warning', color: 'orange', elements: 'Concerns' },
  note: { label: 'Note', color: 'gray', elements: 'Concerns' },
  pass: { label: 'Pass', color: 'green', elements: 'Checked' },
};

export const elementsOf = (hexagon: Hexagon): PlacedElement[] => [
  ...hexagon.drivingPorts.map(({ behavior }) => behavior),
  ...hexagon.applicationServices,
  ...hexagon.domainCore,
  ...hexagon.drivenPorts,
];

export const moduleChangeOf = (hexagon: Hexagon): OutlineChange =>
  hexagon.module.change ??
  (elementsOf(hexagon).some(({ change }) => change !== 'unchanged')
    ? 'modified'
    : 'unchanged');

export const placedById = (
  outline: Pick<ArchitectureOutline, 'hexagons' | 'unplaced'>,
): Map<string, PlacedElement> =>
  new Map(
    [
      ...outline.hexagons.flatMap((hexagon) => [
        ...elementsOf(hexagon),
        ...hexagon.exposed,
      ]),
      ...outline.unplaced,
    ].map((element) => [element.id, element]),
  );

export const isDrivenPort = (pattern: BuildingBlockKind | null): boolean =>
  (DRIVEN_PORTS as readonly (BuildingBlockKind | null)[]).includes(pattern);

export type ArchitectureKind =
  | 'hexagon'
  | 'domainCore'
  | 'application'
  | 'actor'
  | 'caller'
  | 'adapterIn'
  | 'adapterOut'
  | 'drivingPort'
  | 'service'
  | 'element'
  | 'drivenPort';

export interface ArchitectureKindMeta {
  word: string;
  subtitle?: string;
  name?: string;
  label?: string;
  about?: {
    eyebrow: string;
    title?: (portName: string) => string;
    text: (portName: string) => string;
    port?: string;
  };
}

export const DOMAIN_CORE_NAME = 'Domain core';

export const ARCHITECTURE_KIND_META: Record<
  ArchitectureKind,
  ArchitectureKindMeta
> = {
  hexagon: { word: 'module', name: 'Module · hexagon' },
  domainCore: { word: 'domain core', label: DOMAIN_CORE_NAME },
  application: { word: 'application', label: 'Application' },
  actor: {
    word: 'actor',
    about: {
      eyebrow: 'Actor',
      text: () => 'Invokes this port, through an in adapter.',
    },
  },
  caller: {
    word: 'unknown caller',
    subtitle: 'caller unknown',
    label: 'Another subsystem',
    about: {
      eyebrow: 'Caller · unknown',
      text: (port) =>
        `${port} is invoked by no actor and no manual process, so another subsystem calls it. Which one is not in the design document.`,
      port: 'Calls',
    },
  },
  adapterIn: {
    word: 'in adapter, not designed',
    subtitle: 'not designed',
    name: 'In / out adapter',
    label: 'in adapter',
    about: {
      eyebrow: 'In adapter · not designed',
      title: (port) => `In adapter for ${port}`,
      text: (port) =>
        `Turns a request into a call of the driving port ${port}: a REST endpoint, a UI, a message listener. The design document holds no adapters.`,
      port: 'Adapts',
    },
  },
  adapterOut: {
    word: 'out adapter, not designed',
    subtitle: 'not designed',
    name: 'In / out adapter',
    label: 'out adapter',
    about: {
      eyebrow: 'Out adapter · not designed',
      title: (port) => `Out adapter for ${port}`,
      text: (port) =>
        `Implements the driven port ${port} with a technology: a database, a message broker, an HTTP client. The design document holds no adapters.`,
      port: 'Implements',
    },
  },
  drivingPort: { word: 'driving port', name: 'Driving port' },
  service: { word: 'application service', name: 'Application service' },
  element: { word: 'domain core', name: DOMAIN_CORE_NAME },
  drivenPort: { word: 'driven port', name: 'Driven port' },
};
