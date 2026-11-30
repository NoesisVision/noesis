import { z } from 'zod';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import type { Handler } from '#backend/core/shared/application/handler.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';
import { NotFoundError } from '#backend/core/shared/domain/errors.ts';
import { DECISION_OUTCOMES, DecisionVO } from '../domain/decision.ts';
import type { LeaveRequestSnapshot } from '../domain/leave-request.ts';
import { RequestIdVO } from '../domain/request-id.ts';
import type { RequestsRepository } from '../domain/requests.repository.ts';
import { ExistingRequestCommandSchema } from './existing-request-command.ts';

/** The employer's answer as it comes in. */
export const DecisionInputSchema = z.object({
  outcome: z.enum(DECISION_OUTCOMES),
  note: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('What the employer writes; sending a request back needs one.'),
});
export type DecisionInput = z.infer<typeof DecisionInputSchema>;

export const DecideRequestCommandSchema = ExistingRequestCommandSchema.extend(
  DecisionInputSchema.shape,
);

/** @noesis command */
export type DecideRequestCommand = z.infer<typeof DecideRequestCommandSchema> & {
  principal: PrincipalVO;
};

/** @noesis applicationService */
export type DecideRequestHandler = Handler<DecideRequestCommand, LeaveRequestSnapshot>;

export function decideRequestHandler(
  requestsRepo: Pick<RequestsRepository, 'get' | 'save'>,
  clock: Clock,
): DecideRequestHandler {
  return {
    /** For the employer: accepts a waiting request, rejects it, or sends it back to be corrected. */
    async handle({ id, outcome, note, principal }) {
      principal.ensureEmployer();
      const request = await requestsRepo.get(RequestIdVO.of(id));
      if (request === null) throw new NotFoundError('request', id);

      request.decide(DecisionVO.of(outcome, note), principal.id, clock.now());
      await requestsRepo.save(request);
      return request.snapshot();
    },
  };
}
