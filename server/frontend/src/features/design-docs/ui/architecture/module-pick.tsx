import { useMemo, useState } from 'react';
import type { SideEntry } from '#/shared/ui/side-list.tsx';
import {
  elementsOf,
  type Hexagon,
  moduleChangeOf,
} from '../../architecture-outline.ts';
import { ChangeMark } from '../model-tree/change-mark.tsx';
import { KindIcon } from '../model-tree/kind-icon.tsx';
import { counted } from '../plural.ts';

export interface ModulePick {
  entries: SideEntry[];
  picked: string;
  onPick: (module: string) => void;
}

export function useModulePick(
  hexagons: readonly Hexagon[],
  following: readonly string[],
  opening: string | null = null,
): { shown: Hexagon[]; pick: ModulePick | null } {
  const sorted = useMemo(
    () => [...hexagons].sort((a, b) => a.module.id.localeCompare(b.module.id)),
    [hexagons],
  );
  const holderOf = (ids: readonly string[]): string | null =>
    sorted.find((hexagon) =>
      [...elementsOf(hexagon), ...hexagon.exposed].some(({ id }) =>
        ids.includes(id),
      ),
    )?.module.id ?? null;
  const key = following.join(' ');
  const [state, setState] = useState<{ chosen: string | null; key: string }>(
    () => ({
      chosen: holderOf(following) ?? openedAt(sorted, opening),
      key,
    }),
  );
  if (state.key !== key)
    setState({ chosen: holderOf(following) ?? state.chosen, key });
  const { chosen } = state;
  return useMemo(() => {
    const picked =
      sorted.find(({ module }) => module.id === chosen) ?? sorted[0];
    if (picked === undefined) return { shown: [], pick: null };
    const top = Math.min(...sorted.map(depthOf));
    return {
      shown: [picked],
      pick: {
        entries: sorted.map((hexagon) => entryOf(hexagon, top)),
        picked: picked.module.id,
        onPick: (module: string) => setState({ chosen: module, key }),
      },
    };
  }, [sorted, chosen, key]);
}

function entryOf(hexagon: Hexagon, top: number): SideEntry {
  const change = moduleChangeOf(hexagon);
  const elements = elementsOf(hexagon);
  const changed = elements.filter(
    (element) => element.change !== 'unchanged',
  ).length;
  return {
    id: hexagon.module.id,
    name: hexagon.module.name,
    depth: depthOf(hexagon) - top,
    icon: (
      <ChangeMark
        change={change}
        color={`var(--noesis-diagram-change-${change})`}
      >
        <KindIcon kind="module" pattern={undefined} size={16} />
      </ChangeMark>
    ),
    note: `${counted(elements.length, 'element')}${changed > 0 ? `, ${changed} changed` : ''}`,
  };
}

const pathOf = (id: string) => id.slice(id.indexOf('|') + 1);

function openedAt(sorted: readonly Hexagon[], opening: string | null) {
  if (opening === null) return null;
  const path = pathOf(opening);
  return (
    (
      sorted.find(({ module }) => pathOf(module.id) === path) ??
      sorted.find(({ module }) => pathOf(module.id).startsWith(`${path}.`))
    )?.module.id ?? null
  );
}

const depthOf = ({ module }: Hexagon) => module.id.split('.').length;
