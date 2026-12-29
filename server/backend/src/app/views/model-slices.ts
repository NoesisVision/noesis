import type {
  Relation,
  SystemModel,
} from '#backend/app/system-model/system-model';
import type { HeldSlice } from './view-desk';
import type { Views } from './views';

const CONTAINS: ReadonlySet<Relation['kind']> = new Set<Relation['kind']>([
  'module_contains_module',
  'module_contains_block',
  'exposes',
]);

export function slicesOf(model: SystemModel, views: Views): HeldSlice[] {
  return [
    ...modelSlicesOf(model).map((slice) => ({
      ...slice,
      name: views.names[slice.id] ?? slice.name,
    })),
    ...views.views.map(({ id, name, holds }) => ({
      id,
      kind: 'view' as const,
      name,
      holds: [...holds],
    })),
  ];
}

function modelSlicesOf(model: SystemModel): HeldSlice[] {
  const containerOf = new Map<string, string>();
  const insideOf = new Map<string, string[]>();
  const heldBy = new Map<string, string[]>();
  for (const { kind, from, to } of model.relations)
    if (CONTAINS.has(kind)) {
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
