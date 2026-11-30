import type { LeaveRequestAggregate } from './leave-request.ts';

/** The working days off an employee is granted in a calendar year. */
export const ANNUAL_ALLOWANCE = 26;

/** An allowance as it travels: plain data. */
export interface LeaveAllowanceSnapshot {
  year: number;
  granted: number;
  taken: number;
  left: number;
}

/**
 * What an employee has of a year's leave: granted, taken and left.
 * @noesis valueObject
 */
export class LeaveAllowanceVO {
  readonly year: number;
  readonly granted: number;
  readonly taken: number;

  private constructor(year: number, taken: number) {
    this.year = year;
    this.granted = ANNUAL_ALLOWANCE;
    this.taken = taken;
  }

  /** Days are taken by the requests that hold them: waiting or granted. */
  static of(year: number, requests: readonly LeaveRequestAggregate[]): LeaveAllowanceVO {
    const taken = requests
      .filter((request) => request.holdsDays() && request.period.year === year)
      .reduce((sum, request) => sum + request.days, 0);
    return new LeaveAllowanceVO(year, taken);
  }

  get left(): number {
    return this.granted - this.taken;
  }

  snapshot(): LeaveAllowanceSnapshot {
    return {
      year: this.year,
      granted: this.granted,
      taken: this.taken,
      left: this.left,
    };
  }
}
