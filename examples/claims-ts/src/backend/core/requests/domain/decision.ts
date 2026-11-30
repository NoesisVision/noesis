import { InvalidRequestError } from '#backend/core/shared/domain/errors.ts';

export const DECISION_OUTCOMES = ['accepted', 'rejected', 'returned'] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

/**
 * The employer's answer to a waiting request; sending a request back says
 * what to correct.
 * @noesis valueObject
 */
export class DecisionVO {
  readonly outcome: DecisionOutcome;
  /** What the employer wrote, if anything. */
  readonly note: string | undefined;

  private constructor(outcome: DecisionOutcome, note: string | undefined) {
    this.outcome = outcome;
    this.note = note;
  }

  static of(outcome: DecisionOutcome, note?: string): DecisionVO {
    if (outcome === 'returned' && note === undefined) {
      throw new InvalidRequestError(['note_required']);
    }
    return new DecisionVO(outcome, note);
  }
}
