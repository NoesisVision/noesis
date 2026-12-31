import type { ChangeId } from './changes/change-id';

export type Entity = 'change' | 'document' | 'design document' | 'system model';

export class NotFoundError extends Error {
  readonly entity: Entity;
  readonly id: string;
  readonly change: ChangeId | undefined;

  constructor(entity: Entity, id: string, change?: ChangeId) {
    const where =
      change === undefined ? '' : ` in change ${JSON.stringify(change)}`;
    super(`No ${entity} ${JSON.stringify(id)}${where}.`);
    this.name = 'NotFoundError';
    this.entity = entity;
    this.id = id;
    this.change = change;
  }
}
