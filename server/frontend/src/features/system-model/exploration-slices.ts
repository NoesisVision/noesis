import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import type { View, Views } from '#backend/app/views/views.ts';
import { type ElementChoice, NO_PICKS } from './exploration-choice.ts';
import { CONTAINMENT } from './exploration-relations.ts';

export interface Slice {
  id: string;
  kind: 'layer' | 'deployable_unit' | 'view';
  name: string;
  modelName: string | null;
  by: View['by'] | 'model';
  holds: readonly string[];
}

export const choiceOf = ({ holds }: Slice): ElementChoice => ({
  shown: new Set(),
  picks: { ...NO_PICKS, added: new Set(holds) },
});

export const slicesOf = (
  model: SystemModel,
  { views, names }: Pick<Views, 'views' | 'names'>,
): Slice[] => [
  ...modelSlicesOf(model).map((slice) => ({
    ...slice,
    name: names[slice.id] ?? slice.name,
    modelName: slice.name,
    by: 'model' as const,
  })),
  ...views.map(({ id, name, by, holds }) => ({
    id,
    kind: 'view' as const,
    name,
    modelName: null,
    by,
    holds,
  })),
];

function modelSlicesOf(
  model: SystemModel,
): { id: string; kind: Slice['kind']; name: string; holds: string[] }[] {
  const containerOf = new Map<string, string>();
  const insideOf = new Map<string, string[]>();
  const heldBy = new Map<string, string[]>();
  for (const { kind, from, to } of model.relations)
    if (CONTAINMENT.has(kind)) {
      containerOf.set(to, from);
      if (kind !== 'module_contains_module')
        insideOf.set(from, [...(insideOf.get(from) ?? []), to]);
    } else if (
      kind === 'layer_contains_block' ||
      kind === 'unit_contains_module'
    )
      heldBy.set(from, [...(heldBy.get(from) ?? []), to]);

  const holdsOf = (id: string): string[] => {
    const added = new Set<string>();
    const addInside = (held: string) => {
      added.add(held);
      for (const inside of insideOf.get(held) ?? []) addInside(inside);
    };
    for (const held of heldBy.get(id) ?? []) {
      addInside(held);
      for (
        let round = containerOf.get(held);
        round !== undefined;
        round = containerOf.get(round)
      )
        added.add(round);
    }
    return [...added];
  };

  return [
    ...model.layers.map(({ id, name }) => ({
      id,
      kind: 'layer' as const,
      name,
    })),
    ...model.deployableUnits.map(({ id, name }) => ({
      id,
      kind: 'deployable_unit' as const,
      name,
    })),
  ]
    .map((slice) => ({ ...slice, holds: holdsOf(slice.id) }))
    .filter(({ holds }) => holds.length > 0);
}
