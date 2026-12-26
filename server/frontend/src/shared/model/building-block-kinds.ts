import type { BuildingBlockKind } from '#backend/app/system-model/system-model.ts';

const WHAT_IT_IS = {
  aggregate: 'object',
  entity: 'object',
  value_object: 'value',
  domain_service: 'service',
  application_service: 'application',
  repository: 'drivenPort',
  factory: 'service',
  gateway: 'drivenPort',
  provider: 'drivenPort',
  publisher: 'drivenPort',
  in_adapter: 'adapter',
  out_adapter: 'adapter',
  technical_service: 'technical',
  command: 'message',
  event: 'message',
  query: 'message',
  dto: 'value',
} as const satisfies Record<BuildingBlockKind, string>;

export const BUILDING_BLOCK_KINDS = Object.keys(
  WHAT_IT_IS,
) as BuildingBlockKind[];

const ofWhat = (...what: (typeof WHAT_IT_IS)[BuildingBlockKind][]) =>
  BUILDING_BLOCK_KINDS.filter((kind) => what.includes(WHAT_IT_IS[kind]));

export const PASSED_VALUES: readonly BuildingBlockKind[] = ofWhat(
  'value',
  'message',
);

export const DOMAIN_TYPES: readonly BuildingBlockKind[] = ofWhat(
  'object',
  'value',
  'message',
);

export const DRIVEN_PORTS: readonly BuildingBlockKind[] = ofWhat('drivenPort');

export const MESSAGES: readonly BuildingBlockKind[] = ofWhat('message');
