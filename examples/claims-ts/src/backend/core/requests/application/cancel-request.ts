import { z } from 'zod';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';
import type { LeaveRequestSnapshot } from '../domain/leave-request.ts';
import { RequestIdVO } from '../domain/request-id.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';
import { ExistingRequestCommandSchema } from './existing-request-command.ts';

/** Adds nothing to the base: which request, and who gives its days back. */
export const CancelRequestCommandSchema = ExistingRequestCommandSchema;

/** @noesis command */
export type CancelRequestCommand = z.infer<typeof CancelRequestCommandSchema> & {
  principal: PrincipalVO;
};

/** @noesis applicationService */
export type CancelRequestHandler = Handler<CancelRequestCommand, LeaveRequestSnapshot>;

export function cancelRequestHandler(
  requestsRepo: Pick<RequestsRepository, 'getOwn' | 'save'>,
  clock: Clock,
): CancelRequestHandler {
  return {
    /** For its employee: gives back days the employer granted, before the first of them. */
    async handle({ id, principal }) {
      principal.ensureEmployee();
      const request = await requestsRepo.getOwn(
        RequestIdVO.of(id),
        principal.id,
      );

      request.cancel(clock.now());
      await requestsRepo.save(request);
      return request.snapshot();
    },
  };
}
