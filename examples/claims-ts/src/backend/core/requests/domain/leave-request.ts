import { PersonIdVO } from '#backend/core/access/domain/person.ts';
import { dayOf } from '#backend/core/shared/domain/clock.ts';
import { ConflictError } from '#backend/core/shared/domain/errors.ts';
import type { DecisionVO, DecisionOutcome } from './decision.ts';
import { DateRangeVO, type DateRangeSnapshot } from '#backend/core/shared/domain/date-range.ts';
import type { LeavePolicy } from './leave-policy.ts';
import type { RequestDraftVO } from './request-draft.ts';
import { RequestEventVO, type RequestEventSnapshot } from './request-event.ts';
import { RequestIdVO } from './request-id.ts';

/**
 * submitted: waits for the employer. accepted: the days are granted.
 * rejected: refused for good. returned: sent back to the employee to correct.
 * withdrawn: taken back by the employee.
 */
export type RequestStatus =
  | 'submitted'
  | 'accepted'
  | 'rejected'
  | 'returned'
  | 'withdrawn';

/** A request as it travels and is stored: plain data. */
export interface LeaveRequestSnapshot {
  id: string;
  employee: string;
  period: DateRangeSnapshot;
  days: number;
  status: RequestStatus;
  history: RequestEventSnapshot[];
}

type Act = DecisionOutcome | 'resubmitted' | 'withdrawn';

const TRANSITIONS: Record<
  Act,
  { from: readonly RequestStatus[]; to: RequestStatus }
> = {
  accepted: { from: ['submitted'], to: 'accepted' },
  rejected: { from: ['submitted'], to: 'rejected' },
  returned: { from: ['submitted'], to: 'returned' },
  resubmitted: { from: ['returned'], to: 'submitted' },
  withdrawn: { from: ['submitted', 'returned'], to: 'withdrawn' },
};

/**
 * An employee's request for days off, and everything that happened to it.
 * @noesis aggregate
 */
export class LeaveRequestAggregate {
  readonly id: RequestIdVO;
  /** Whose days off these are. */
  readonly employee: PersonIdVO;
  #period: DateRangeVO;
  /** The working days in the period. */
  #days: number;
  #status: RequestStatus;
  readonly #history: RequestEventVO[];

  private constructor(
    id: RequestIdVO,
    employee: PersonIdVO,
    period: DateRangeVO,
    days: number,
    status: RequestStatus,
    history: RequestEventVO[],
  ) {
    this.id = id;
    this.employee = employee;
    this.#period = period;
    this.#days = days;
    this.#status = status;
    this.#history = history;
  }

  /**
   * The employee's draft, filed to wait for the employer, if the policy lets
   * it through against the employee's other requests.
   */
  static file(
    id: RequestIdVO,
    employee: PersonIdVO,
    draft: RequestDraftVO,
    others: readonly LeaveRequestAggregate[],
    policy: LeavePolicy,
    at: Date,
  ): LeaveRequestAggregate {
    const days = policy.admit(draft, others, dayOf(at));
    return new LeaveRequestAggregate(
      id,
      employee,
      draft.period,
      days,
      'submitted',
      [new RequestEventVO('filed', employee, at)],
    );
  }

  static restore(snapshot: LeaveRequestSnapshot): LeaveRequestAggregate {
    return new LeaveRequestAggregate(
      RequestIdVO.of(snapshot.id),
      PersonIdVO.of(snapshot.employee),
      DateRangeVO.of(snapshot.period.from, snapshot.period.to),
      snapshot.days,
      snapshot.status,
      snapshot.history.map((event) => RequestEventVO.restore(event)),
    );
  }

  get period(): DateRangeVO {
    return this.#period;
  }

  get days(): number {
    return this.#days;
  }

  get status(): RequestStatus {
    return this.#status;
  }

  get history(): readonly RequestEventVO[] {
    return this.#history;
  }

  belongsTo(employee: PersonIdVO): boolean {
    return this.employee.equals(employee);
  }

  /** A request waiting for the employer's decision. */
  isWaiting(): boolean {
    return this.#status === 'submitted';
  }

  /** A request that holds its days: one waiting for a decision, or granted. */
  holdsDays(): boolean {
    return this.#status === 'submitted' || this.#status === 'accepted';
  }

  /** Holds one of the period's days. */
  clashesWith(period: DateRangeVO): boolean {
    return this.holdsDays() && this.#period.overlaps(period);
  }

  /** The employer's answer. */
  decide(decision: DecisionVO, by: PersonIdVO, at: Date): void {
    this.#move(
      decision.outcome,
      new RequestEventVO(decision.outcome, by, at, decision.note),
    );
  }

  /**
   * The employee's corrected days, sent to the employer again, if the policy
   * lets them through against the employee's other requests.
   */
  resubmit(
    draft: RequestDraftVO,
    others: readonly LeaveRequestAggregate[],
    policy: LeavePolicy,
    at: Date,
  ): void {
    const days = policy.admit(
      draft,
      others.filter((other) => !other.id.equals(this.id)),
      dayOf(at),
    );
    this.#move(
      'resubmitted',
      new RequestEventVO('resubmitted', this.employee, at),
    );
    this.#period = draft.period;
    this.#days = days;
  }

  /** The employee takes back a request the employer has not settled. */
  withdraw(at: Date): void {
    this.#move('withdrawn', new RequestEventVO('withdrawn', this.employee, at));
  }

  snapshot(): LeaveRequestSnapshot {
    return {
      id: this.id.value,
      employee: this.employee.value,
      period: this.#period.snapshot(),
      days: this.#days,
      status: this.#status,
      history: this.#history.map((event) => event.snapshot()),
    };
  }

  #move(act: Act, event: RequestEventVO): void {
    const transition = TRANSITIONS[act];
    if (!transition.from.includes(this.#status)) {
      throw new ConflictError(`a ${this.#status} request cannot be ${act}`);
    }
    this.#status = transition.to;
    this.#history.push(event);
  }
}
