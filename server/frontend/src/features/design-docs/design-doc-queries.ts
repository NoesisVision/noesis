import { isElementId, isWithin, nameOf } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { writtenIn } from './change-set.ts';
import { fieldOf, keysOf, topSetOf, unitOf } from './design-doc-change-sets.ts';
import { valueOf } from './design-doc-field.ts';
import {
  CONTAINED_KINDS,
  isPart,
  type PartOwner,
  type UnitRef,
} from './design-doc-unit.ts';
import { type RelationLike, typeOf } from './relations.ts';
import { rulesUnder } from './rules.ts';

export function unitNameOf(doc: DesignDocumentInput, ref: UnitRef): string {
  switch (ref.kind) {
    case 'rule':
    case 'scenario': {
      const unit = unitOf(doc, ref);
      const name = unit === null ? null : valueOf(fieldOf(unit, 'name'));
      return typeof name === 'string' ? name : nameOf(ref.id);
    }
    case 'module':
    case 'building_block':
    case 'behavior':
    case 'actor':
    case 'manual_process':
    case 'problem':
    case 'extends':
      return nameOf(ref.id);
    case 'result': {
      const output = unitOf(doc, ref);
      const type = output === null ? null : typeOf(output as RelationLike);
      return type === null ? ref.id : nameOf(type);
    }
    default:
      return ref.id;
  }
}

export function decisionsSolving(
  doc: DesignDocumentInput,
  problemId: string,
): string[] {
  return writtenIn(doc.relations).flatMap((relation) =>
    relation.kind === 'decision_solves_problem' && relation.to === problemId
      ? [relation.from]
      : [],
  );
}

export function unitsWithin(doc: DesignDocumentInput, ref: UnitRef): number {
  if (!isElementId(ref.id) || (isPart(ref.kind) && ref.kind !== 'rule'))
    return 0;
  return CONTAINED_KINDS.flatMap((kind) => keysOf(topSetOf(doc, kind))).filter(
    (id) => id !== ref.id && isWithin(id, ref.id),
  ).length;
}

export const rulesOf = (doc: DesignDocumentInput, owner: PartOwner): string[] =>
  writtenIn(rulesUnder(doc, owner.id)).map(({ id }) => id);
