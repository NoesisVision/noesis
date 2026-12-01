import type { LeaveRequestSnapshot } from '#backend/core/requests/domain/leave-request.ts';
import type { LeaveRequests, RequestView } from '#test/contract/leave-requests.ts';

/** The contract carried out at one layer, on a world of its own. */
export interface LeaveRequestsDriver extends LeaveRequests {
  /** Lets go of what the driver holds, such as a rendered page. */
  close(): void;
}

/** A request as the handlers return it (its snapshot) or the API sends it. */
export function viewOf(request: LeaveRequestSnapshot): RequestView {
  return {
    id: request.id,
    employee: request.employee,
    kind: request.kind,
    from: request.period.from,
    to: request.period.to,
    days: request.days,
    status: request.status,
    history: request.history.map(({ type, by }) => ({ type, by })),
  };
}
