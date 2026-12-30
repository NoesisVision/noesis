import { modelWordOf } from '#/shared/ui/title-case.ts';

const WORDS = {
  module: ['module', 'modules'],
  building_block: ['building block', 'building blocks'],
  behavior: ['behavior', 'behaviors'],
  rule: ['rule', 'rules'],
  scenario: ['scenario', 'scenarios'],
  actor: ['actor', 'actors'],
  manual_process: ['manual process', 'manual processes'],
  problem: ['problem', 'problems'],
  decision: ['decision', 'decisions'],
  deployable_unit: ['deployable unit', 'deployable units'],
  library: ['library', 'libraries'],
  layer: ['layer', 'layers'],
  deployment_container: ['deployment container', 'deployment containers'],
} as const;

export type WordedKind = keyof typeof WORDS;

export const kindLabelOf = (kind: WordedKind): string =>
  modelWordOf(WORDS[kind][0]);

export const kindsLabelOf = (kind: WordedKind): string =>
  modelWordOf(WORDS[kind][1]);

export const kindInProseOf = (kind: WordedKind): string => WORDS[kind][0];
