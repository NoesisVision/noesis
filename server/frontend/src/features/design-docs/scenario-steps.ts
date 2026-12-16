import type {
  ScenarioStep,
  ScenarioStepKind,
} from '#backend/app/system-model/system-model.ts';

export const STEP_KINDS: readonly ScenarioStepKind[] = [
  'given',
  'when',
  'then',
];

export const STEP_KEYWORD: Record<ScenarioStepKind, string> = {
  given: 'Given',
  when: 'When',
  // oxlint-disable-next-line unicorn/no-thenable
  then: 'Then', // NOSONAR
};

export const keywordOf = (
  steps: readonly ScenarioStep[],
  index: number,
): string => {
  const kind = steps[index]!.kind;
  return index > 0 && steps[index - 1]!.kind === kind
    ? 'And'
    : STEP_KEYWORD[kind];
};

export const nextKindAfter = (
  steps: readonly ScenarioStep[],
): ScenarioStepKind => {
  const last = steps.at(-1)?.kind;
  if (last === undefined) return 'given';
  return STEP_KINDS[Math.min(STEP_KINDS.indexOf(last) + 1, 2)]!;
};
