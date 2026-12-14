import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { type ElementChoice, NO_PICKS } from './exploration-choice.ts';
import { CONTAINMENT } from './exploration-relations.ts';

/*
 * The ways the model is cut across its modules: a layer, by the blocks it
 * places, and a deployable unit, by the modules it ships. Neither is drawn
 * as a card; each is a diagram of its own, of what it holds.
 */

export interface Slice {
  id: string;
  kind: 'layer' | 'deployable_unit';
  name: string;
  /** All it holds, with what is inside that and the modules round it: what its diagram opens on. */
  holds: ElementChoice;
}

/** The model's slices, layers first; one that holds nothing has no diagram to show. */
export function slicesOf(model: SystemModel): Slice[] {
  const containerOf = new Map<string, string>();
  const insideOf = new Map<string, string[]>();
  const heldBy = new Map<string, string[]>();
  for (const { kind, from, to } of model.relations)
    if (CONTAINMENT.has(kind)) {
      containerOf.set(to, from);
      // A unit names each module it ships, the parents among them: another
      // module of such a parent may be another unit's.
      if (kind !== 'module_contains_module')
        insideOf.set(from, [...(insideOf.get(from) ?? []), to]);
    } else if (
      kind === 'layer_contains_block' ||
      kind === 'unit_contains_module'
    )
      heldBy.set(from, [...(heldBy.get(from) ?? []), to]);

  const holdsOf = (id: string): ElementChoice => {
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
    return { shown: new Set(), picks: { ...NO_PICKS, added } };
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
    .filter(({ holds }) => holds.picks.added.size > 0);
}
