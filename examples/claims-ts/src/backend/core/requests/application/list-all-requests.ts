import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { LeaveRequestAggregate, LeaveRequestSnapshot } from '../domain/leave-request.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';

/** @noesis query */
export interface ListAllRequestsQuery {
  principal: PrincipalVO;
}

/** @noesis applicationService */
export type ListAllRequestsHandler = Handler<ListAllRequestsQuery, LeaveRequestSnapshot[]>;

const waitingFirst = (request: LeaveRequestAggregate): number =>
  request.isWaiting() ? 0 : 1;

export function listAllRequestsHandler(
  requestsRepo: Pick<RequestsRepository, 'listAll'>,
): ListAllRequestsHandler {
  return {
    /** For the employer: every request, those waiting for a decision first. */
    async handle({ principal }) {
      principal.ensureEmployer();
      const all = await requestsRepo.listAll();
      return all
        .toSorted(
          (one, other) =>
            waitingFirst(one) - waitingFirst(other) ||
            one.period.from.localeCompare(other.period.from),
        )
        .map((request) => request.snapshot());
    },
  };
}
