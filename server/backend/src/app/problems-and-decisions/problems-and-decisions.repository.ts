import type { ProblemsAndDecisions } from './problems-and-decisions';

export interface ProblemsAndDecisionsRepository {
  get(): Promise<ProblemsAndDecisions>;

  update(
    revise: (known: ProblemsAndDecisions) => ProblemsAndDecisions,
  ): Promise<void>;
}

export type ProblemsAndDecisionsReader = Pick<
  ProblemsAndDecisionsRepository,
  'get'
>;
