import {
  ARCHITECTURE_KIND_META,
  type ArchitectureKind,
  type ArchitectureKindMeta,
} from '../../architecture-outline.ts';

export interface Kind extends ArchitectureKindMeta {
  type: 'hexagon' | 'domainCore' | 'card';
}

export const KINDS: Record<ArchitectureKind, Kind> = {
  hexagon: { ...ARCHITECTURE_KIND_META.hexagon, type: 'hexagon' },
  domainCore: { ...ARCHITECTURE_KIND_META.domainCore, type: 'domainCore' },
  application: { ...ARCHITECTURE_KIND_META.application, type: 'domainCore' },
  actor: card('actor'),
  caller: card('caller'),
  adapterIn: card('adapterIn'),
  adapterOut: card('adapterOut'),
  drivingPort: card('drivingPort'),
  service: card('service'),
  element: card('element'),
  drivenPort: card('drivenPort'),
};

export const SWATCH_ELEMENT: Partial<
  Record<ArchitectureKind, 'behavior' | 'building_block'>
> = {
  drivingPort: 'behavior',
  service: 'building_block',
  element: 'building_block',
  drivenPort: 'building_block',
};

export const isFrame = (kind: ArchitectureKind) => KINDS[kind].type !== 'card';

export const fades = (
  kind: ArchitectureKind,
  picked: readonly ArchitectureKind[] | undefined,
) => picked !== undefined && !isFrame(kind) && !picked.includes(kind);

export interface LegendEntry {
  label: string;
  kinds: ArchitectureKind[];
}

export const LEGEND = legendEntries();

function legendEntries(): LegendEntry[] {
  const entries = new Map<string, ArchitectureKind[]>();
  for (const kind of Object.keys(KINDS) as ArchitectureKind[]) {
    const { name } = KINDS[kind];
    if (name === undefined || isFrame(kind)) continue;
    const kinds = entries.get(name);
    if (kinds) kinds.push(kind);
    else entries.set(name, [kind]);
  }
  return [...entries].map(([label, kinds]) => ({ label, kinds }));
}

function card(kind: ArchitectureKind): Kind {
  return { ...ARCHITECTURE_KIND_META[kind], type: 'card' };
}
