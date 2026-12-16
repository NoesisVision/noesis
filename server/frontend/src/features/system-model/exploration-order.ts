import { type ExploredElement, groupOf } from './exploration.model.ts';

const REST = 'rest';

export const PLACING_ORDER = [
  'module',
  'domain_service',
  'application_service',
  'factory',
  REST,
  'value_object',
  'dto',
] as const;

const RANK = new Map<string, number>(
  PLACING_ORDER.map((group, at) => [group, at]),
);
const REST_RANK = PLACING_ORDER.indexOf(REST);

const placingRankOf = (element: ExploredElement): number =>
  RANK.get(groupOf(element)) ?? REST_RANK;

export const inPlacingOrder = <Element extends ExploredElement>(
  elements: readonly Element[],
): Element[] =>
  elements.toSorted((a, b) => placingRankOf(a) - placingRankOf(b));
