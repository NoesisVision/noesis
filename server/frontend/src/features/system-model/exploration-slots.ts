import { nameOf } from '#/shared/model/element-id.ts';
import type {
  Cardinality,
  SystemModel,
  TypeId,
} from '#backend/app/system-model/system-model.ts';
import {
  type DrawnRelationKind,
  type Reach,
  RELATION_OF_REACH,
} from './exploration-relations.ts';

export type SlotRelation = Extract<
  DrawnRelationKind,
  'state' | 'input' | 'output'
>;

export interface Slot {
  relation: SlotRelation;
  holder: string;
  name: string;
  type: TypeId;
  typeName: string;
  cardinality: Cardinality;
  position: number | null;
}

interface ExposedBehavior {
  id: string;
  name: string;
}

export interface ModelSlots {
  of: ReadonlyMap<string, readonly Slot[]>;
  behaviors: ReadonlyMap<string, readonly ExposedBehavior[]>;
}

const NONE: readonly Slot[] = [];

export function slotsOf(model: SystemModel): ModelSlots {
  const behaviorName = new Map(
    model.behaviors.map(({ id, name }) => [id, name]),
  );
  const of = new Map<string, Slot[]>();
  const behaviors = new Map<string, ExposedBehavior[]>();
  const add = (slot: Slot) =>
    of.set(slot.holder, [...(of.get(slot.holder) ?? []), slot]);
  const slot = (
    relation: SlotRelation,
    found: {
      from: string;
      to: TypeId;
      name: string;
      cardinality: Cardinality;
    },
    position: number | null,
  ): Slot => ({
    relation,
    holder: found.from,
    name: found.name,
    type: found.to,
    typeName: nameOf(found.to),
    cardinality: found.cardinality,
    position,
  });
  for (const relation of model.relations)
    switch (relation.kind) {
      case 'has_state':
        add(slot('state', relation, null));
        break;
      case 'has_input':
        add(slot('input', relation, relation.position));
        break;
      case 'has_output':
        add(slot('output', relation, null));
        break;
      case 'exposes': {
        const name = behaviorName.get(relation.to);
        if (name === undefined) break;
        behaviors.set(relation.from, [
          ...(behaviors.get(relation.from) ?? []),
          { id: relation.to, name },
        ]);
        break;
      }
    }
  const rank = (one: Slot) =>
    one.relation === 'input' ? (one.position ?? 0) : Infinity;
  for (const [holder, list] of of)
    if (list.some(({ relation }) => relation !== 'state'))
      of.set(
        holder,
        list.toSorted((a, b) => rank(a) - rank(b)),
      );
  return { of, behaviors };
}

interface BehaviorSlot extends Slot {
  behavior: ExposedBehavior;
}

export interface TypeRelations {
  state: readonly Slot[];
  input: readonly BehaviorSlot[];
  output: readonly BehaviorSlot[];
  behaves: boolean;
}

export function relationsOfType(
  slots: ModelSlots,
  type: string,
): TypeRelations {
  const exposed = slots.behaviors.get(type) ?? [];
  const ofBehaviors = exposed.flatMap((behavior) =>
    (slots.of.get(behavior.id) ?? NONE).map((one) => ({ ...one, behavior })),
  );
  return {
    state: (slots.of.get(type) ?? NONE).filter(
      ({ relation }) => relation === 'state',
    ),
    input: ofBehaviors.filter(({ relation }) => relation === 'input'),
    output: ofBehaviors.filter(({ relation }) => relation === 'output'),
    behaves: exposed.length > 0,
  };
}

export type WalkStep = Slot & { behavior?: ExposedBehavior };

const slotKeyOf = (step: WalkStep) =>
  `${step.relation}|${step.behavior?.id ?? ''}|${step.name}`;

export const isSlotReach = (reach: Reach): boolean => {
  const kind =
    reach === 'contains' || reach === 'isPartOf'
      ? undefined
      : RELATION_OF_REACH.get(reach);
  return kind === 'state' || kind === 'input' || kind === 'output';
};

export const isOwnSlotReach = (reach: Reach): boolean =>
  reach === 'hasState' || reach === 'hasInput' || reach === 'hasOutput';

export const walkKeyOf = (path: readonly WalkStep[], index: number) =>
  path
    .slice(0, index + 1)
    .map(slotKeyOf)
    .join(' › ');
