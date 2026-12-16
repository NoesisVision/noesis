import { nameOf } from '#/shared/model/element-id.ts';
import type {
  DesignDocumentInput,
  DesignedRelationInput,
  DesignedRelationKeyInput,
} from '#backend/app/design-docs/design-doc.ts';
import { cardinalitySuffixOf } from './cardinality.ts';
import type { ChangeSetInput } from './change-set.ts';
import { valueOf } from './design-doc-field.ts';

export const RELATION_KIND_OF = {
  property: 'has_state',
  parameter: 'has_input',
  result: 'has_output',
  extends: 'extends',
} as const satisfies Record<string, DesignedRelationInput['kind']>;
export type RelationPartKind = keyof typeof RELATION_KIND_OF;

type RelationOf<Kind extends DesignedRelationInput['kind']> = Extract<
  DesignedRelationInput,
  { kind: Kind }
>;
type KeyOf<Kind extends DesignedRelationKeyInput['kind']> = Extract<
  DesignedRelationKeyInput,
  { kind: Kind }
>;

export type DesignedStateInput = RelationOf<'has_state'>;
export type DesignedInputInput = RelationOf<'has_input'>;
export type DesignedOutputInput = RelationOf<'has_output'>;
export type DesignedExtendsInput = RelationOf<'extends'>;

export const OUTPUT_NAME = 'result' satisfies DesignedOutputInput['name'];

export interface RelationLike {
  kind: string;
  from: string;
  to?: unknown;
  name?: string;
  position?: unknown;
}

const NAMED_SLOT_KINDS: ReadonlySet<string> = new Set([
  'has_state',
  'has_input',
  'has_output',
] satisfies DesignedRelationInput['kind'][]);

export const CONTAINING_RELATION = {
  module: 'module_contains_module',
  building_block: 'module_contains_block',
  behavior: 'exposes',
} as const satisfies Record<string, DesignedRelationInput['kind']>;

export const CONTAINMENT_KINDS: ReadonlySet<string> = new Set(
  Object.values(CONTAINING_RELATION),
);

export const GOVERNING_KINDS: ReadonlySet<string> = new Set([
  'behavior_governs_rule',
  'process_governs_rule',
] satisfies DesignedRelationInput['kind'][]);

export const relationKeyOf = (relation: RelationLike): string =>
  NAMED_SLOT_KINDS.has(relation.kind) && relation.name !== undefined
    ? `${relation.kind}|${relation.from}|#${relation.name}`
    : `${relation.kind}|${relation.from}|${String(relation.to)}`;

export const isRelation = (item: unknown): item is RelationLike =>
  typeof item === 'object' &&
  item !== null &&
  'kind' in item &&
  typeof item.kind === 'string' &&
  'from' in item &&
  typeof item.from === 'string';

const relationOfPart = (
  kind: RelationPartKind,
  owner: string,
  id: string,
): RelationLike =>
  kind === 'extends'
    ? { kind: RELATION_KIND_OF[kind], from: owner, to: id }
    : { kind: RELATION_KIND_OF[kind], from: owner, name: id };

export const relationKeyOfPart = (
  kind: RelationPartKind,
  owner: string,
  id: string,
): string => relationKeyOf(relationOfPart(kind, owner, id));

export const typeOf = (relation: RelationLike): string | null => {
  const { to } = relation;
  if (typeof to === 'string') return to;
  const value = valueOf(to as { value: unknown } | undefined);
  return typeof value === 'string' ? value : null;
};

type PartsOf = {
  property: ChangeSetInput<DesignedStateInput, KeyOf<'has_state'>>;
  parameter: ChangeSetInput<DesignedInputInput, KeyOf<'has_input'>>;
  result: ChangeSetInput<DesignedOutputInput, KeyOf<'has_output'>>;
  extends: ChangeSetInput<DesignedExtendsInput, KeyOf<'extends'>>;
};

export function relationsFrom<Kind extends RelationPartKind>(
  doc: DesignDocumentInput,
  kind: Kind,
  owner: string,
): PartsOf[Kind] {
  const relationKind = RELATION_KIND_OF[kind];
  const from = <Item extends RelationLike>(items: Item[] | undefined) =>
    (items ?? [])
      .filter((item) => item.kind === relationKind && item.from === owner)
      .sort((a, b) => positionOf(a) - positionOf(b));
  return {
    added: from(doc.relations?.added),
    modified: from(doc.relations?.modified),
    removed: from(doc.relations?.removed),
  } as unknown as PartsOf[Kind];
}

export function relationsTo<Kind extends RelationPartKind>(
  doc: DesignDocumentInput,
  kind: Kind,
  target: string,
): PartsOf[Kind] {
  const relationKind = RELATION_KIND_OF[kind];
  const to = <Item extends RelationLike>(items: Item[] | undefined) =>
    (items ?? []).filter(
      (item) => item.kind === relationKind && typeOf(item) === target,
    );
  return {
    added: to(doc.relations?.added),
    modified: to(doc.relations?.modified),
    removed: to(doc.relations?.removed),
  } as unknown as PartsOf[Kind];
}

const positionOf = ({ position }: RelationLike): number => {
  const value = valueOf(position as { value: unknown } | undefined);
  return typeof value === 'number' ? value : Number.MAX_SAFE_INTEGER;
};

export const slotLabelOf = (type: string, cardinality: string | null): string =>
  `${nameOf(type)}${cardinalitySuffixOf(cardinality)}`;
