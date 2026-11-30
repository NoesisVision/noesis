import type { PersonIdVO } from '#backend/core/access/domain/person.ts';
import {
  LeaveRequestAggregate,
  type LeaveRequestSnapshot,
} from '#backend/core/requests/domain/leave-request.ts';
import type { RequestIdVO } from '#backend/core/requests/domain/request-id.ts';
import type { RequestsRepository } from '#backend/core/requests/domain/requests.repository.ts';
import { NotFoundError } from '#backend/core/shared/domain/errors.ts';

/**
 * The only store this demo has: gone when the process ends. It keeps
 * snapshots, so a request read back is a fresh one, apart from the caller's.
 * @noesis outAdapter
 */
export class InMemoryRequestsRepository implements RequestsRepository {
  private readonly byId = new Map<string, LeaveRequestSnapshot>();

  async get(id: RequestIdVO): Promise<LeaveRequestAggregate | null> {
    const found = this.byId.get(id.value);
    return found === undefined ? null : LeaveRequestAggregate.restore(found);
  }

  async getOwn(
    id: RequestIdVO,
    employee: PersonIdVO,
  ): Promise<LeaveRequestAggregate> {
    const request = await this.get(id);
    if (request === null || !request.belongsTo(employee)) {
      throw new NotFoundError('request', id.value);
    }
    return request;
  }

  async listFor(employee: PersonIdVO): Promise<LeaveRequestAggregate[]> {
    const all = await this.listAll();
    return all.filter((request) => request.belongsTo(employee));
  }

  async listAll(): Promise<LeaveRequestAggregate[]> {
    return [...this.byId.values()].map((snapshot) =>
      LeaveRequestAggregate.restore(snapshot),
    );
  }

  async save(request: LeaveRequestAggregate): Promise<void> {
    this.byId.set(request.id.value, request.snapshot());
  }
}
