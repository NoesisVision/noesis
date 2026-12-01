import { USER_HEADER } from '#backend/adapters/in/api/fake-auth.ts';
import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { LeaveAllowanceSnapshot } from '#backend/core/requests/domain/leave-allowance.ts';
import type { LeaveRequestSnapshot } from '#backend/core/requests/domain/leave-request.ts';
import type { AllowanceView } from '#test/contract/leave-requests.ts';
import type { Outcome } from '#test/dsl/outcome.ts';
import { startWorld } from '#test/support/world.ts';
import { type LeaveRequestsDriver, viewOf } from './driver.ts';

/** The statuses the API refuses an act with; any other failure is thrown on. */
const REFUSALS = new Set([403, 404, 409, 422]);

/** The contract at the HTTP layer: each call is one request to the API. */
export function httpDriver(): LeaveRequestsDriver {
  const { app } = startWorld();

  async function call<Value, View>(
    as: PersonAggregate,
    method: string,
    path: string,
    body: unknown,
    view: (value: Value) => View,
  ): Promise<Outcome<View>> {
    const response = await app.request(`/api${path}`, {
      method,
      headers: { [USER_HEADER]: as.id.value, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.ok) {
      return { ok: true, value: view((await response.json()) as Value) };
    }
    if (!REFUSALS.has(response.status)) {
      throw new Error(`${method} ${path} answered ${response.status}`);
    }
    const refusal = (await response.json()) as { violations?: string[] };
    return { ok: false, violations: refusal.violations ?? [] };
  }

  const requestsOf = (requests: LeaveRequestSnapshot[]) => requests.map(viewOf);
  const allowanceOf = ({ granted, taken, left }: LeaveAllowanceSnapshot): AllowanceView => ({
    granted,
    taken,
    left,
  });

  return {
    file: (as, period) => call(as, 'POST', '/requests', { period }, viewOf),
    takeOnDemand: (as, period) =>
      call(as, 'POST', '/requests/on-demand', { period }, viewOf),
    decide: (as, id, decision) =>
      call(as, 'POST', `/requests/${id}/decision`, decision, viewOf),
    withdraw: (as, id) =>
      call(as, 'POST', `/requests/${id}/withdrawal`, undefined, viewOf),
    resubmit: (as, id, period) =>
      call(as, 'PUT', `/requests/${id}`, { period }, viewOf),
    cancel: (as, id) =>
      call(as, 'POST', `/requests/${id}/cancellation`, undefined, viewOf),
    ownRequests: (as) => call(as, 'GET', '/requests/own', undefined, requestsOf),
    allRequests: (as) => call(as, 'GET', '/requests', undefined, requestsOf),
    allowance: (as) => call(as, 'GET', '/allowance', undefined, allowanceOf),
    close() {},
  };
}
