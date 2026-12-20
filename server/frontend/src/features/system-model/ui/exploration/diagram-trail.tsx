import {
  IconArrowsLeftRight,
  IconHexagons,
  IconTimeline,
} from '@tabler/icons-react';
import { createContext, useContext } from 'react';
import { Menu } from '#/shared/design-system/menu.tsx';
import type { ExploredElement } from '../../system-model-exploration.ts';

type DiagramKind = 'sequence' | 'relations' | 'architecture';

export interface DiagramStop {
  kind: DiagramKind;
  id: string;
}

export interface DiagramTrail {
  onOpen: (step: DiagramStop) => void;
  onMove: (id: string) => void;
  onBack: (() => void) | null;
  backTo: string | null;
  sequenced: (id: string) => boolean;
  moduleOf: (id: string) => string | null;
}

export const DiagramTrailContext = createContext<DiagramTrail>({
  onOpen: () => {},
  onMove: () => {},
  onBack: null,
  backTo: null,
  sequenced: () => false,
  moduleOf: () => null,
});

export const useDiagramTrail = () => useContext(DiagramTrailContext);

const DIAGRAM_WORD: Record<DiagramKind, string> = {
  sequence: 'sequence',
  relations: 'relations',
  architecture: 'architecture',
};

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
  const { onOpen, sequenced, moduleOf } = useDiagramTrail();
  const module = moduleOf(id);
  const here = (step: DiagramStop) =>
    step.kind === current.kind && step.id === current.id;
  const items: {
    step: DiagramStop;
    label: string;
    Icon: typeof IconTimeline;
  }[] = [];
  if (sequenced(id))
    items.push({
      step: { kind: 'sequence', id },
      label: 'Show sequence',
      Icon: IconTimeline,
    });
  items.push({
    step: { kind: 'relations', id },
    label: 'Show relations',
    Icon: IconArrowsLeftRight,
  });
  if (module !== null)
    items.push({
      step: { kind: 'architecture', id: module },
      label: 'Show architecture',
      Icon: IconHexagons,
    });
  return items.map(({ step, label, Icon }) => (
    <Menu.Item
      key={step.kind}
      leftSection={<Icon size={14} stroke={1.8} aria-hidden />}
      disabled={here(step)}
      onClick={() => onOpen(step)}
    >
      {label}
    </Menu.Item>
  ));
}

export function useBack() {
  const { onBack, backTo } = useDiagramTrail();
  return onBack === null || backTo === null ? null : { to: backTo, onBack };
}
