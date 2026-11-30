import { z } from 'zod';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';
import type { LeavePolicy } from '../domain/leave-policy.ts';
import type { LeaveRequestSnapshot } from '../domain/leave-request.ts';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '../domain/request-draft.ts';
import { RequestIdVO } from '../domain/request-id.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';
import { DateRangeInputSchema } from '#backend/core/shared/application/date-range-input.ts';
import { ExistingRequestCommandSchema } from './existing-request-command.ts';

export const ResubmitRequestCommandSchema = ExistingRequestCommandSchema.extend({
  period: DateRangeInputSchema.describe('The corrected days off.'),
});

/** @noesis command */
export type ResubmitRequestCommand = z.infer<typeof ResubmitRequestCommandSchema> & {
  principal: PrincipalVO;
};

/** @noesis applicationService */
export type ResubmitRequestHandler = Handler<ResubmitRequestCommand, LeaveRequestSnapshot>;

export function resubmitRequestHandler(
  requestsRepo: Pick<RequestsRepository, 'getOwn' | 'listFor' | 'save'>,
  clock: Clock,
  policy: LeavePolicy,
): ResubmitRequestHandler {
  return {
    /** For its employee: sends a request the employer returned again, with corrected days. */
    async handle({ id, period, principal }) {
      principal.ensureEmployee();
      const request = await requestsRepo.getOwn(
        RequestIdVO.of(id),
        principal.id,
      );
      const draft = new RequestDraftVO(DateRangeVO.of(period.from, period.to));
      const others = await requestsRepo.listFor(principal.id);

      request.resubmit(draft, others, policy, clock.now());
      await requestsRepo.save(request);
      return request.snapshot();
    },
  };
}
