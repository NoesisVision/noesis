import type { Relation } from '#backend/app/system-model/system-model';

export type RelationOf<Kind extends Relation['kind']> = Extract<
  Relation,
  { kind: Kind }
>;
