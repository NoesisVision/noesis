import type { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';

/**
 * planned: asked for ahead, and waits for the employer's decision.
 * on_demand: taken the day it begins, with no decision, a few days a year.
 */
export type LeaveKind = 'planned' | 'on_demand';

export interface DraftContext {
  /** The day the draft is sent, `YYYY-MM-DD`. */
  today: string;
  /** What the employee has left of the year the draft is in. */
  daysLeft: number;
  /** What the employee has left of that year's days on demand. */
  onDemandLeft: number;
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
  readonly kind: LeaveKind;

  constructor(period: DateRangeVO, kind: LeaveKind = 'planned') {
    this.period = period;
    this.kind = kind;
  }

  /**
   * Counts the draft's working days and names every rule it breaks. Leave on
   * demand meets two rules more: it begins the day it is taken, and it fits
   * in what is left of the year's days on demand.
   */
  assess(context: DraftContext): Assessment {
    const days = this.period.workingDays();
    const onDemand = this.kind === 'on_demand';
    const violations = [
      ...(this.period.startsBefore(context.today) ? ['period_in_past'] : []),
      ...(this.period.spansYears() ? ['period_spans_years'] : []),
      ...(days === 0 ? ['no_working_day'] : []),
      ...(days > context.daysLeft ? ['allowance_exceeded'] : []),
      ...(onDemand && this.period.startsAfter(context.today)
        ? ['on_demand_not_today']
        : []),
      ...(onDemand && days > context.onDemandLeft ? ['on_demand_exceeded'] : []),
    ];
    return { days, violations };
  }
}
