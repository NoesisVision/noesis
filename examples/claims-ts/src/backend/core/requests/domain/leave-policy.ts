import {
  ConflictError,
  InvalidRequestError,
} from '#backend/core/shared/domain/errors.ts';
import { LeaveAllowanceVO } from './leave-allowance.ts';
import type { LeaveRequestAggregate } from './leave-request.ts';
import type { RequestDraftVO } from './request-draft.ts';

/**
 * The rules a draft meets against the employee's other requests: it fits in
 * what is left of the year, and of the year's days on demand if it is one,
 * and it shares no day with a request holding its days. No one request can
 * tell, so no one request holds these rules.
 * @noesis domainService
 */
export class LeavePolicy {
  /**
   * The working days of a draft the rules let through: a draft they block,
   * or one that shares a day with a request holding its days, is refused.
   */
  admit(
    draft: RequestDraftVO,
    others: readonly LeaveRequestAggregate[],
    today: string,
  ): number {
    const allowance = LeaveAllowanceVO.of(draft.period.year, others);
    const { days, violations } = draft.assess({
      today,
      daysLeft: allowance.left,
      onDemandLeft: allowance.onDemandLeft,
    });
    if (violations.length > 0) throw new InvalidRequestError(violations);

    if (others.some((other) => other.clashesWith(draft.period))) {
      throw new ConflictError('the days overlap another request');
    }
    return days;
  }
}
