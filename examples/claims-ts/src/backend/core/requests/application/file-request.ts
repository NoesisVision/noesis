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

export const FileRequestCommandSchema = z.object({
  period: DateRangeInputSchema.describe('The days off.'),
});

/** @noesis command */
export type FileRequestCommand = z.infer<typeof FileRequestCommandSchema> & {
  principal: PrincipalVO;
};

/** @noesis applicationService */
export type FileRequestHandler = Handler<FileRequestCommand, LeaveRequestSnapshot>;

export function fileRequestHandler(
  requestsRepo: Pick<RequestsRepository, 'listFor' | 'save'>,
  clock: Clock,
  policy: LeavePolicy,
): FileRequestHandler {
  return {
    /** For an employee: files the draft at the server's instant, to wait for the employer. */
    async handle({ period, principal }) {
      principal.ensureEmployee();
      const draft = new RequestDraftVO(DateRangeVO.of(period.from, period.to));
      const others = await requestsRepo.listFor(principal.id);

      const request = LeaveRequestAggregate.file(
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
