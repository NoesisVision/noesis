import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { DecisionInput } from '#backend/core/requests/application/decide-request.ts';
import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';
import type { RequestStatus } from '#backend/core/requests/domain/leave-request.ts';

/*
 * What a spec may do to the application and what it may see of it, in the
 * words of the domain. A step spec and a process spec are written against
 * this contract alone; a driver carries each call out at one layer: the
 * handlers, the HTTP API or the page (test/drivers).
 *
 * Each method is one interaction, and names the behavior it reaches.
 */

/** A request as every layer can show it. */
export interface RequestView {
  id: string;
  employee: string;
  from: string;
  to: string;
  days: number;
  status: RequestStatus;
  history: { type: string; by: string }[];
}

export interface AllowanceView {
  granted: number;
  taken: number;
  left: number;
}

/**
 * How an interaction ended. A refusal lists the rules the request broke, by
 * their codes; it lists none when the act itself was not open to that person
 * or did not fit the state of things. Which of those it was is a layer's own
 * matter (a status code, a missing button), and no spec here tells them apart.
 */
export type Outcome<Value> =
  | { ok: true; value: Value }
  | { ok: false; violations: readonly string[] };

export interface LeaveRequests {
  /** @noesis invokes FileRequestHandler.handle */
  file(as: PersonAggregate, period: DateRangeInput): Promise<Outcome<RequestView>>;

  /** @noesis invokes DecideRequestHandler.handle */
  decide(
    as: PersonAggregate,
    id: string,
    decision: DecisionInput,
  ): Promise<Outcome<RequestView>>;

  /** @noesis invokes WithdrawRequestHandler.handle */
  withdraw(as: PersonAggregate, id: string): Promise<Outcome<RequestView>>;

  /** @noesis invokes ResubmitRequestHandler.handle */
  resubmit(
    as: PersonAggregate,
    id: string,
    period: DateRangeInput,
  ): Promise<Outcome<RequestView>>;

  /** @noesis invokes ListOwnRequestsHandler.handle */
  ownRequests(as: PersonAggregate): Promise<Outcome<RequestView[]>>;

  /** @noesis invokes ListAllRequestsHandler.handle */
  allRequests(as: PersonAggregate): Promise<Outcome<RequestView[]>>;

  /** @noesis invokes FindAllowanceHandler.handle */
  allowance(as: PersonAggregate): Promise<Outcome<AllowanceView>>;
}

/** The value of an interaction that must have gone through. */
export function done<Value>(outcome: Outcome<Value>): Value {
  if (!outcome.ok) {
    throw new Error(
      `Expected it to go through, but it was refused${
        outcome.violations.length === 0
          ? ''
          : `: ${outcome.violations.join(', ')}`
      }`,
    );
  }
  return outcome.value;
}

/** What a spec expects of an interaction that must be refused. */
export function refused(...violations: string[]): Outcome<never> {
  return { ok: false, violations };
}
