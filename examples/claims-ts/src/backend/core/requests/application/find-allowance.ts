import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';
import { LeaveAllowanceVO, type LeaveAllowanceSnapshot } from '../domain/leave-allowance.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';

/** @noesis query */
export interface FindAllowanceQuery {
  principal: PrincipalVO;
}

/** @noesis applicationService */
export type FindAllowanceHandler = Handler<FindAllowanceQuery, LeaveAllowanceSnapshot>;

export function findAllowanceHandler(
  requestsRepo: Pick<RequestsRepository, 'listFor'>,
  clock: Clock,
): FindAllowanceHandler {
  return {
    /** For an employee: what they have left of this year's leave. */
    async handle({ principal }) {
      principal.ensureEmployee();
      const own = await requestsRepo.listFor(principal.id);
      return LeaveAllowanceVO.of(clock.now().getUTCFullYear(), own).snapshot();
    },
  };
}
