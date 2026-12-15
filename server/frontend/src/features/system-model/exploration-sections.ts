import { kindsLabelOf } from '#/shared/model/element-words.ts';
import {
  type Exploration,
  type ExploredKind,
  groupOf,
} from './exploration.model.ts';

export interface ElementSection {
  title: string;
  groups: { group: string; count: number }[];
}

const SECTIONS = [
  'module',
  'building_block',
  'behavior',
  'actor',
  'manual_process',
  'deployable_unit',
  'library',
  'layer',
  'deployment_container',
] as const satisfies readonly ExploredKind[];

export function elementSectionsOf(exploration: Exploration): ElementSection[] {
  return SECTIONS.map((kind) => {
    const counts = new Map<string, number>();
    for (const element of exploration.elements)
      if (element.kind === kind)
        counts.set(groupOf(element), (counts.get(groupOf(element)) ?? 0) + 1);
    return {
      title: kindsLabelOf(kind),
      groups: [...counts].map(([group, count]) => ({ group, count })),
    };
  }).filter(({ groups }) => groups.length > 0);
}
