import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { LeaveRequestSnapshot } from '../domain/leave-request.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';

/** @noesis query */
export interface ListOwnRequestsQuery {
  principal: PrincipalVO;
}

/** @noesis applicationService */
export type ListOwnRequestsHandler = Handler<ListOwnRequestsQuery, LeaveRequestSnapshot[]>;

export function listOwnRequestsHandler(
  requestsRepo: Pick<RequestsRepository, 'listFor'>,
): ListOwnRequestsHandler {
  return {
    /** For an employee: their requests, the earliest days first. */
    async handle({ principal }) {
      principal.ensureEmployee();
      const own = await requestsRepo.listFor(principal.id);
      return own
        .toSorted((one, other) => one.period.from.localeCompare(other.period.from))
        .map((request) => request.snapshot());
    },
  };
}
