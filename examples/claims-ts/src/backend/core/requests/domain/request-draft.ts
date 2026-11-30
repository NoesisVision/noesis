import type { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';

export interface DraftContext {
  /** The day the draft is sent, `YYYY-MM-DD`. */
  today: string;
  /** What the employee has left of the year the draft is in. */
  daysLeft: number;
}

export interface Assessment {
  days: number;
  violations: string[];
}

/**
 * What an employee asks for, before the rules have looked at it.
 * @noesis valueObject
 */
export class RequestDraftVO {
  readonly period: DateRangeVO;

  constructor(period: DateRangeVO) {
    this.period = period;
  }

  /** Counts the draft's working days and names every rule it breaks. */
  assess(context: DraftContext): Assessment {
    const days = this.period.workingDays();
    const violations = [
      ...(this.period.startsBefore(context.today) ? ['period_in_past'] : []),
      ...(this.period.spansYears() ? ['period_spans_years'] : []),
      ...(days === 0 ? ['no_working_day'] : []),
      ...(days > context.daysLeft ? ['allowance_exceeded'] : []),
    ];
    return { days, violations };
  }
}
