import { z } from 'zod';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';
import type { LeavePolicy } from '../domain/leave-policy.ts';
import { LeaveRequestAggregate, type LeaveRequestSnapshot } from '../domain/leave-request.ts';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '../domain/request-draft.ts';
import { RequestIdVO } from '../domain/request-id.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';
import { DateRangeInputSchema } from '#backend/core/shared/application/date-range-input.ts';

export const TakeOnDemandCommandSchema = z.object({
  period: DateRangeInputSchema.describe('The days off, the first of them today.'),
});

/** @noesis command */
export type TakeOnDemandCommand = z.infer<typeof TakeOnDemandCommandSchema> & {
  principal: PrincipalVO;
};

/** @noesis applicationService */
export type TakeOnDemandHandler = Handler<TakeOnDemandCommand, LeaveRequestSnapshot>;

export function takeOnDemandHandler(
  requestsRepo: Pick<RequestsRepository, 'listFor' | 'save'>,
  clock: Clock,
  policy: LeavePolicy,
): TakeOnDemandHandler {
  return {
    /** For an employee: takes days off from today, granted with no decision of the employer. */
    async handle({ period, principal }) {
      principal.ensureEmployee();
      const draft = new RequestDraftVO(
        DateRangeVO.of(period.from, period.to),
        'on_demand',
      );
      const others = await requestsRepo.listFor(principal.id);

      const request = LeaveRequestAggregate.takeOnDemand(
        RequestIdVO.mint(),
        principal.id,
        draft,
        others,
        policy,
        clock.now(),
      );
      await requestsRepo.save(request);
      return request.snapshot();
    },
  };
}
