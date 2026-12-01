import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type {
  DecideRequestHandler,
  DecisionInput,
} from '#backend/core/requests/application/decide-request.ts';
import type { FileRequestHandler } from '#backend/core/requests/application/file-request.ts';
import type { FindAllowanceHandler } from '#backend/core/requests/application/find-allowance.ts';
import type { ListAllRequestsHandler } from '#backend/core/requests/application/list-all-requests.ts';
import type { ListOwnRequestsHandler } from '#backend/core/requests/application/list-own-requests.ts';
import type { ResubmitRequestHandler } from '#backend/core/requests/application/resubmit-request.ts';
import type { WithdrawRequestHandler } from '#backend/core/requests/application/withdraw-request.ts';
import type { Role } from '#backend/core/access/domain/person.ts';
import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';
import type { RequestStatus } from '#backend/core/requests/domain/leave-request.ts';
import type { Reaches, Step } from './process.ts';

/*
 * What a spec may do to the application and what it may see of it, in the
 * words of the domain. A step spec and a process spec are written against
 * this contract alone; a driver carries each call out at one layer: the
 * handlers, the HTTP API or the page (test/drivers).
 *
 * `LeaveRequests` is what a driver carries out, each call made as someone.
 * `Commands` and `Queries` are the same interactions as a process spec makes
 * them, by someone acting in their role (`actors.ts`); each names the
 * behavior it reaches in its type, and its first sentence names the step.
 * Each answers a `Step`, the interaction not yet made. `ROLES` says which of
 * them are open to whom.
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
  file(as: PersonAggregate, period: DateRangeInput): Promise<Outcome<RequestView>>;

  decide(
    as: PersonAggregate,
    id: string,
    decision: DecisionInput,
  ): Promise<Outcome<RequestView>>;

  withdraw(as: PersonAggregate, id: string): Promise<Outcome<RequestView>>;

  resubmit(
    as: PersonAggregate,
    id: string,
    period: DateRangeInput,
  ): Promise<Outcome<RequestView>>;

  ownRequests(as: PersonAggregate): Promise<Outcome<RequestView[]>>;

  allRequests(as: PersonAggregate): Promise<Outcome<RequestView[]>>;

  allowance(as: PersonAggregate): Promise<Outcome<AllowanceView>>;
}

/** What someone does to the application. */
export interface Commands {
  /** File a request. */
  readonly file: Reaches<
    FileRequestHandler,
    (period: DateRangeInput) => Step<Outcome<RequestView>>
  >;

  /** Decide a waiting request. */
  readonly decide: Reaches<
    DecideRequestHandler,
    (id: string, decision: DecisionInput) => Step<Outcome<RequestView>>
  >;

  /** Withdraw a waiting request. */
  readonly withdraw: Reaches<
    WithdrawRequestHandler,
    (id: string) => Step<Outcome<RequestView>>
  >;

  /** Resubmit a returned request. */
  readonly resubmit: Reaches<
    ResubmitRequestHandler,
    (id: string, period: DateRangeInput) => Step<Outcome<RequestView>>
  >;
}

/** What someone sees of the application. */
export interface Queries {
  /** List own requests. */
  readonly ownRequests: Reaches<
    ListOwnRequestsHandler,
    () => Step<Outcome<RequestView[]>>
  >;

  /** List every request. */
  readonly allRequests: Reaches<
    ListAllRequestsHandler,
    () => Step<Outcome<RequestView[]>>
  >;

  /** Check the days left. */
  readonly allowance: Reaches<
    FindAllowanceHandler,
    () => Step<Outcome<AllowanceView>>
  >;
}

/** An interaction, by its name in the contract. */
type Interaction = keyof Commands | keyof Queries;

/**
 * Who does what: the role of the domain that plays each role of a spec, and
 * the interactions open to it. What is not listed is what that role cannot
 * do (`Cannot` in `actors.ts`).
 */
export const ROLES = {
  Employee: {
    role: 'employee',
    may: ['file', 'withdraw', 'resubmit', 'ownRequests', 'allowance'],
  },
  Employer: {
    role: 'employer',
    may: ['decide', 'allRequests'],
  },
} as const satisfies Record<
  string,
  { role: Role; may: readonly Interaction[] }
>;

/** A role someone acts in. */
export type RoleName = keyof typeof ROLES;

/** The interactions open to `Name`. */
export type Open<Name extends RoleName> = (typeof ROLES)[Name]['may'][number];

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

/** The one thing in a list that must hold exactly one. */
export function only<Item>(items: readonly Item[]): Item {
  const [item, ...others] = items;
  if (item === undefined || others.length > 0) {
    throw new Error(`Expected one, but there are ${items.length}`);
  }
  return item;
}
