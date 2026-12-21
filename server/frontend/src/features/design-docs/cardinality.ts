import type { Cardinality } from '#backend/app/system-model/system-model.ts';

export const CARDINALITIES = [
  '1',
  '0..1',
  '*',
] as const satisfies readonly Cardinality[];

export const cardinalitySuffixOf = (cardinality: string | null): string =>
  cardinality === null || cardinality === '1' ? '' : ` [${cardinality}]`;

const MEANING = {
  '1': 'exactly one',
  '0..1': 'one or none',
  '*': 'any number',
} as const satisfies Record<Cardinality, string>;

export const cardinalityChoiceOf = (cardinality: Cardinality): string =>
  `${cardinalitySuffixOf(cardinality).trim() || cardinality} — ${MEANING[cardinality]}`;

const MARK_WORDS = {
  '*': 'many',
  '0..1': 'optional',
} as const satisfies Partial<Record<Cardinality, string>>;

export type MarkedCardinality = keyof typeof MARK_WORDS;

export const isMarked = (
  cardinality: string | null | undefined,
): cardinality is MarkedCardinality =>
  cardinality != null && Object.hasOwn(MARK_WORDS, cardinality);

export const markWordOf = (cardinality: string | null | undefined) =>
  isMarked(cardinality) ? MARK_WORDS[cardinality] : null;
