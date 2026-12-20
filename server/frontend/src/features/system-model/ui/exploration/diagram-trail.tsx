import {
  IconArrowsLeftRight,
  IconHexagons,
  IconTimeline,
} from '@tabler/icons-react';
import { createContext, useContext } from 'react';
import { Menu } from '#/shared/design-system/menu.tsx';
import type { ExploredElement } from '../../system-model-exploration.ts';

export type DiagramKind = 'sequence' | 'relations' | 'architecture';

export interface DiagramStop {
  kind: DiagramKind;
  id: string;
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
}

export const DiagramTrailContext = createContext<DiagramTrail>({
  trail: NO_TRAIL,
  onOpen: () => {},
  onMove: () => {},
  onGo: () => {},
  sequenced: () => false,
  moduleOf: () => null,
});

export const useDiagramTrail = () => useContext(DiagramTrailContext);

const DIAGRAM_WORD: Record<DiagramKind, string> = {
  sequence: 'sequence',
  relations: 'relations',
  architecture: 'architecture',
};

export const DIAGRAMS: readonly {
  kind: DiagramKind;
  label: string;
  Icon: typeof IconTimeline;
}[] = [
  { kind: 'sequence', label: 'Sequence', Icon: IconTimeline },
  { kind: 'relations', label: 'Relations', Icon: IconArrowsLeftRight },
  { kind: 'architecture', label: 'Architecture', Icon: IconHexagons },
];

export const iconOf = (kind: DiagramKind) =>
  DIAGRAMS.find((each) => each.kind === kind)?.Icon ?? IconTimeline;

export function stopFor(
  kind: DiagramKind,
  id: string,
  { sequenced, moduleOf }: Pick<DiagramTrail, 'sequenced' | 'moduleOf'>,
): DiagramStop | null {
  if (kind === 'sequence') return sequenced(id) ? { kind, id } : null;
  if (kind === 'relations') return { kind, id };
  const module = moduleOf(id);
  return module === null ? null : { kind, id: module };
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
}: {
  id: string;
  current: DiagramStop;
}) {
  const trail = useDiagramTrail();
  return DIAGRAMS.flatMap(({ kind, Icon }) => {
    const step = stopFor(kind, id, trail);
    return step === null
      ? []
      : [
          <Menu.Item
            key={kind}
            leftSection={<Icon size={14} stroke={1.8} aria-hidden />}
            disabled={sameStop(step, current)}
            onClick={() => trail.onOpen(step)}
          >
            Show {DIAGRAM_WORD[kind]}
          </Menu.Item>,
        ];
  });
}
