import type { PersonSnapshot } from '#backend/core/access/domain/person.ts';
import type { DecisionInput } from '#backend/core/requests/application/decide-request.ts';
import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';
import type { LeaveAllowanceSnapshot } from '#backend/core/requests/domain/leave-allowance.ts';
import type { LeaveRequestSnapshot } from '#backend/core/requests/domain/leave-request.ts';

/** What reaches the backend: the browser's `fetch`, or a spec's stand-in for it. */
export type Fetch = (
  path: string,
  init?: RequestInit,
) => Response | Promise<Response>;

export interface Refusal {
  ok: false;
  error: string;
  violations: readonly string[];
}

export type ApiResult<T> = { ok: true; value: T } | Refusal;

interface ErrorBody {
  error?: string;
  violations?: string[];
}

/** The backend's API as the page calls it, each call in the name of `user`. */
export function createClient(fetch: Fetch) {
  async function call<T>(
    user: string,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<ApiResult<T>> {
    const response = await fetch(`/api${path}`, {
      method,
      headers: {
        'x-user': user,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.ok) return { ok: true, value: (await response.json()) as T };

    const refused = (await response.json()) as ErrorBody;
    return {
      ok: false,
      error: refused.error ?? 'internal',
      violations: refused.violations ?? [],
    };
  }

  return {
    people: () => call<PersonSnapshot[]>('', 'GET', '/people'),
    ownRequests: (user: string) =>
      call<LeaveRequestSnapshot[]>(user, 'GET', '/requests/own'),
    allRequests: (user: string) =>
      call<LeaveRequestSnapshot[]>(user, 'GET', '/requests'),
    allowance: (user: string) =>
      call<LeaveAllowanceSnapshot>(user, 'GET', '/allowance'),
    file: (user: string, period: DateRangeInput) =>
      call<LeaveRequestSnapshot>(user, 'POST', '/requests', { period }),
    takeOnDemand: (user: string, period: DateRangeInput) =>
      call<LeaveRequestSnapshot>(user, 'POST', '/requests/on-demand', { period }),
    resubmit: (user: string, id: string, period: DateRangeInput) =>
      call<LeaveRequestSnapshot>(user, 'PUT', `/requests/${id}`, { period }),
    decide: (user: string, id: string, decision: DecisionInput) =>
      call<LeaveRequestSnapshot>(user, 'POST', `/requests/${id}/decision`, decision),
    withdraw: (user: string, id: string) =>
      call<LeaveRequestSnapshot>(user, 'POST', `/requests/${id}/withdrawal`),
    cancel: (user: string, id: string) =>
      call<LeaveRequestSnapshot>(user, 'POST', `/requests/${id}/cancellation`),
  };
}

export type Client = ReturnType<typeof createClient>;
