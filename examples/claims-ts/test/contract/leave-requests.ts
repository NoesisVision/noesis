import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { CancelRequestHandler } from '#backend/core/requests/application/cancel-request.ts';
import type {
  DecideRequestHandler,
  DecisionInput,
} from '#backend/core/requests/application/decide-request.ts';
import type { FileRequestHandler } from '#backend/core/requests/application/file-request.ts';
import type { FindAllowanceHandler } from '#backend/core/requests/application/find-allowance.ts';
import type { ListAllRequestsHandler } from '#backend/core/requests/application/list-all-requests.ts';
import type { ListOwnRequestsHandler } from '#backend/core/requests/application/list-own-requests.ts';
import type { ResubmitRequestHandler } from '#backend/core/requests/application/resubmit-request.ts';
import type { TakeOnDemandHandler } from '#backend/core/requests/application/take-on-demand.ts';
import type { WithdrawRequestHandler } from '#backend/core/requests/application/withdraw-request.ts';
import type { Role } from '#backend/core/access/domain/person.ts';
import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';
import type { RequestStatus } from '#backend/core/requests/domain/leave-request.ts';
import type { LeaveKind } from '#backend/core/requests/domain/request-draft.ts';
import type { Outcome } from '#test/dsl/outcome.ts';
import type { Reaches, Step } from '#test/dsl/process.ts';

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
 *
 * This is the application's side of a spec. What it is told with, which
 * names nothing of leave requests, is `test/dsl`.
 */

/** A request as every layer can show it. */
export interface RequestView {
  id: string;
  employee: string;
  kind: LeaveKind;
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

export interface LeaveRequests {
  file(as: PersonAggregate, period: DateRangeInput): Promise<Outcome<RequestView>>;

  takeOnDemand(
    as: PersonAggregate,
    period: DateRangeInput,
  ): Promise<Outcome<RequestView>>;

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

  cancel(as: PersonAggregate, id: string): Promise<Outcome<RequestView>>;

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

  /** Take leave on demand. */
  readonly takeOnDemand: Reaches<
    TakeOnDemandHandler,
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

  /** Cancel granted leave. */
  readonly cancel: Reaches<
    CancelRequestHandler,
    (id: string) => Step<Outcome<RequestView>>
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
 * do (`cannot`, in `actors.ts`).
 */
export const ROLES = {
  Employee: {
    role: 'employee',
    may: [
      'file',
      'takeOnDemand',
      'withdraw',
      'resubmit',
      'cancel',
      'ownRequests',
      'allowance',
    ],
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
