import type { LeaveRequestAggregate } from './leave-request.ts';

/** The working days off an employee is granted in a calendar year. */
export const ANNUAL_ALLOWANCE = 26;

/** How many of them an employee may take on demand. */
export const ON_DEMAND_ALLOWANCE = 4;

/** An allowance as it travels: plain data. */
export interface LeaveAllowanceSnapshot {
  year: number;
  granted: number;
  taken: number;
  left: number;
  onDemandLeft: number;
}

/**
 * What an employee has of a year's leave: granted, taken and left, and how
 * much of it they may still take on demand.
 * @noesis valueObject
 */
export class LeaveAllowanceVO {
  readonly year: number;
  readonly granted: number;
  readonly taken: number;
  /** The days among `taken` that were taken on demand. */
  readonly onDemandTaken: number;

  private constructor(year: number, taken: number, onDemandTaken: number) {
    this.year = year;
    this.granted = ANNUAL_ALLOWANCE;
    this.taken = taken;
    this.onDemandTaken = onDemandTaken;
  }

  /** Days are taken by the requests that hold them: waiting or granted. */
  static of(year: number, requests: readonly LeaveRequestAggregate[]): LeaveAllowanceVO {
    const holding = requests.filter(
      (request) => request.holdsDays() && request.period.year === year,
    );
    const daysOf = (those: readonly LeaveRequestAggregate[]) =>
      those.reduce((sum, request) => sum + request.days, 0);
    return new LeaveAllowanceVO(
      year,
      daysOf(holding),
      daysOf(holding.filter((request) => request.kind === 'on_demand')),
    );
  }

  get left(): number {
    return this.granted - this.taken;
  }

  /** Days on demand come off the year's allowance; this is their own limit. */
  get onDemandLeft(): number {
    return ON_DEMAND_ALLOWANCE - this.onDemandTaken;
  }

  snapshot(): LeaveAllowanceSnapshot {
    return {
      year: this.year,
      granted: this.granted,
      taken: this.taken,
      left: this.left,
      onDemandLeft: this.onDemandLeft,
    };
  }
}
