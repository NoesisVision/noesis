import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { LeaveAllowanceSnapshot } from '#backend/core/requests/domain/leave-allowance.ts';
import type { LeaveRequestSnapshot } from '#backend/core/requests/domain/leave-request.ts';
import {
  ConflictError,
  ForbiddenError,
  InvalidRequestError,
  NotFoundError,
} from '#backend/core/shared/domain/errors.ts';
import type { AllowanceView } from '#test/contract/leave-requests.ts';
import type { Outcome } from '#test/dsl/outcome.ts';
import { startWorld } from '#test/support/world.ts';
import { type LeaveRequestsDriver, viewOf } from './driver.ts';

/** The contract at the application layer: each call is a handler's `handle`. */
export function handlerDriver(): LeaveRequestsDriver {
  const { services } = startWorld();

  return {
    file: (as, period) =>
      answered(
        () => services.fileRequest.handle({ period, principal: as.asPrincipal() }),
        requestView,
      ),
    takeOnDemand: (as, period) =>
      answered(
        () => services.takeOnDemand.handle({ period, principal: as.asPrincipal() }),
        requestView,
      ),
    decide: (as, id, decision) =>
      answered(
        () =>
          services.decideRequest.handle({ id, ...decision, principal: as.asPrincipal() }),
        requestView,
      ),
    withdraw: (as, id) =>
      answered(
        () =>
          services.withdrawRequest.handle({ id, principal: as.asPrincipal() }),
        requestView,
      ),
    resubmit: (as, id, period) =>
      answered(
        () =>
          services.resubmitRequest.handle({ id, period, principal: as.asPrincipal() }),
        requestView,
      ),
    cancel: (as, id) =>
      answered(
        () => services.cancelRequest.handle({ id, principal: as.asPrincipal() }),
        requestView,
      ),
    ownRequests: (as) => listed(() => services.listOwnRequests.handle(principal(as))),
    allRequests: (as) => listed(() => services.listAllRequests.handle(principal(as))),
    allowance: (as) =>
      answered(() => services.findAllowance.handle(principal(as)), allowanceView),
    close() {},
  };
}

const principal = (as: PersonAggregate) => ({ principal: as.asPrincipal() });

const requestView = (request: LeaveRequestSnapshot) => viewOf(request);

const listed = (act: () => Promise<LeaveRequestSnapshot[]>) =>
  answered(act, (requests) => requests.map(requestView));

const allowanceView = ({ granted, taken, left }: LeaveAllowanceSnapshot): AllowanceView => ({
  granted,
  taken,
  left,
});

/** A domain error is a refusal; anything else is a broken spec or a bug, and is thrown on. */
async function answered<Value, View>(
  act: () => Promise<Value>,
  view: (value: Value) => View,
): Promise<Outcome<View>> {
  try {
    return { ok: true, value: view(await act()) };
  } catch (error) {
    if (error instanceof InvalidRequestError) {
      return { ok: false, violations: error.violations };
    }
    if (
      error instanceof ConflictError ||
      error instanceof ForbiddenError ||
      error instanceof NotFoundError
    ) {
      return { ok: false, violations: [] };
    }
    throw error;
  }
}
