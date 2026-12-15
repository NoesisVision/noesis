import { Relation } from './system-model';

export type RelationKey =
  | { readonly kind: string; readonly from: string; readonly to: unknown }
  | { readonly kind: string; readonly from: string; readonly name: string };

export const NAMED_SLOT_KINDS: ReadonlySet<string> = new Set(
  Relation.options
    .filter((option) => 'name' in option.shape)
    .map((option) => option.shape.kind.value),
);

export const relationKeyOf = (relation: RelationKey): string =>
  NAMED_SLOT_KINDS.has(relation.kind) && 'name' in relation
    ? `${relation.kind}|${relation.from}|#${relation.name}`
    : `${relation.kind}|${relation.from}|${'to' in relation ? String(relation.to) : ''}`;
