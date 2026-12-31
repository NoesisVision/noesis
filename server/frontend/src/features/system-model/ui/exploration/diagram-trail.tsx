import {
  IconArrowsLeftRight,
  IconContainer,
  IconHexagons,
  IconRoute,
  IconTimeline,
  IconVersions,
} from '@tabler/icons-react';
import { createContext, useContext } from 'react';
import { Menu } from '#/shared/design-system/menu.tsx';
import type { ExploredElement } from '../../system-model-exploration.ts';

export type DiagramKind =
  | 'sequence'
  | 'relations'
  | 'architecture'
  | 'boundary'
  | 'flow'
  | 'variants';

export interface DiagramStop {
  kind: DiagramKind;
  id: string;
  from?: string;
}

export interface Trail {
  stops: readonly DiagramStop[];
  at: number;
}

export const NO_TRAIL: Trail = { stops: [], at: -1 };

export const trailFrom = (stop: DiagramStop): Trail => ({
  stops: [stop],
  at: 0,
});

export const stopOf = (trail: Trail): DiagramStop | null =>
  trail.stops[trail.at] ?? null;

const sameStop = (one: DiagramStop, other: DiagramStop) =>
  one.kind === other.kind && one.id === other.id;

export function stepOn(trail: Trail, stop: DiagramStop): Trail {
  const here = stopOf(trail);
  if (here !== null && sameStop(here, stop)) return trail;
  return {
    stops: [...trail.stops.slice(0, trail.at + 1), stop],
    at: trail.at + 1,
  };
}

export const stepTo = (trail: Trail, at: number): Trail =>
  at < 0 || at >= trail.stops.length ? trail : { ...trail, at };

export const moveOn = (trail: Trail, id: string): Trail => ({
  ...trail,
  stops: trail.stops.map((stop, index) =>
    index === trail.at ? { ...stop, id } : stop,
  ),
});

export interface DiagramTrail {
  trail: Trail;
  onOpen: (step: DiagramStop) => void;
  onMove: (id: string) => void;
  onGo: (at: number) => void;
  sequenced: (id: string) => boolean;
  moduleOf: (id: string) => string | null;
  rootOf: (id: string) => string | null;
  flowed: (id: string) => boolean;
  contractOf: (id: string) => string | null;
}

export const DiagramTrailContext = createContext<DiagramTrail>({
  trail: NO_TRAIL,
  onOpen: () => {},
  onMove: () => {},
  onGo: () => {},
  sequenced: () => false,
  moduleOf: () => null,
  rootOf: () => null,
  flowed: () => false,
  contractOf: () => null,
});

export const useDiagramTrail = () => useContext(DiagramTrailContext);

const DIAGRAM_WORD: Record<DiagramKind, string> = {
  sequence: 'sequence',
  relations: 'relations',
  architecture: 'architecture',
  boundary: 'boundary',
  flow: 'message flow',
  variants: 'variants',
};

export const DIAGRAMS: readonly {
  kind: DiagramKind;
  label: string;
  Icon: typeof IconTimeline;
}[] = [
  { kind: 'sequence', label: 'Sequence', Icon: IconTimeline },
  { kind: 'relations', label: 'Relations', Icon: IconArrowsLeftRight },
  { kind: 'architecture', label: 'Architecture', Icon: IconHexagons },
  { kind: 'boundary', label: 'Boundary', Icon: IconContainer },
  { kind: 'flow', label: 'Message flow', Icon: IconRoute },
  { kind: 'variants', label: 'Variants', Icon: IconVersions },
];

export const iconOf = (kind: DiagramKind) =>
  DIAGRAMS.find((each) => each.kind === kind)?.Icon ?? IconTimeline;

type Stops = Pick<
  DiagramTrail,
  'sequenced' | 'moduleOf' | 'rootOf' | 'flowed' | 'contractOf'
>;

const SUBJECT_OF = {
  boundary: 'rootOf',
  variants: 'contractOf',
} as const satisfies Partial<Record<DiagramKind, keyof Stops>>;

export function stopFor(
  kind: DiagramKind,
  id: string,
  stops: Stops,
): DiagramStop | null {
  if (kind === 'relations') return { kind, id };
  if (kind === 'sequence') return stops.sequenced(id) ? { kind, id } : null;
  if (kind === 'flow') return stops.flowed(id) ? { kind, id } : null;
  if (kind === 'architecture') {
    const module = stops.moduleOf(id);
    return module === null ? null : { kind, id: module };
  }
  const subject = stops[SUBJECT_OF[kind]](id);
  return subject === null ? null : { kind, id: subject, from: id };
}

export const stopNameOf = (
  { kind, id }: DiagramStop,
  elements: ReadonlyMap<string, ExploredElement>,
) => `the ${DIAGRAM_WORD[kind]} of ${elements.get(id)?.name ?? id}`;

export function moduleOfIn(
  elements: ReadonlyMap<string, ExploredElement>,
  id: string,
): string | null {
  let at = elements.get(id);
  while (at !== undefined && at.kind !== 'module')
    at = at.container === null ? undefined : elements.get(at.container);
  return at?.id ?? null;
}

export function DiagramItems({
  id,
  current,
  kinds,
}: {
  id: string;
  current?: DiagramStop;
  kinds?: readonly DiagramKind[];
}) {
  const trail = useDiagramTrail();
  return DIAGRAMS.flatMap(({ kind, Icon }) => {
    const step =
      kinds === undefined || kinds.includes(kind)
        ? stopFor(kind, id, trail)
        : null;
    return step === null
      ? []
      : [
          <Menu.Item
            key={kind}
            leftSection={<Icon size={14} stroke={1.8} aria-hidden />}
            disabled={current !== undefined && sameStop(step, current)}
            onClick={() => trail.onOpen(step)}
          >
            Show {DIAGRAM_WORD[kind]}
          </Menu.Item>,
        ];
  });
}
