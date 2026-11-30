import type { PersonIdVO } from '#backend/core/access/domain/person.ts';
import type { LeaveRequestAggregate } from './leave-request.ts';
import type { RequestIdVO } from './request-id.ts';

/** @noesis repository */
export interface RequestsRepository {
  get(id: RequestIdVO): Promise<LeaveRequestAggregate | null>;
  /**
   * The employee's own request. Someone else's request is as missing as one
   * that is not there: either throws a `NotFoundError`.
   */
  getOwn(
    id: RequestIdVO,
    employee: PersonIdVO,
  ): Promise<LeaveRequestAggregate>;
  listFor(employee: PersonIdVO): Promise<LeaveRequestAggregate[]>;
  listAll(): Promise<LeaveRequestAggregate[]>;
  /** Stores the request, replacing the one of the same id. */
  save(request: LeaveRequestAggregate): Promise<void>;
}
