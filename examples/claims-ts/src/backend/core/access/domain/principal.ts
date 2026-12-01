import { ForbiddenError } from '#backend/core/shared/domain/errors.ts';
import type { PersonIdVO, Role } from './person.ts';

/**
 * Who a command or a query runs on behalf of, as the sign-in found them: the
 * person, by their id, and the role they act in. All a use case needs to
 * know to let them in, and nothing of the person besides.
 * @noesis valueObject
 */
export class PrincipalVO {
  readonly id: PersonIdVO;
  readonly role: Role;

  constructor(id: PersonIdVO, role: Role) {
    this.id = id;
    this.role = role;
  }

  /** Only an employee files, takes on demand, corrects, withdraws and cancels requests, and reads their own. */
  ensureEmployee(): void {
    if (this.role !== 'employee') {
      throw new ForbiddenError('only an employee files and withdraws requests');
    }
  }

  /** Only the employer decides requests and reads every one of them. */
  ensureEmployer(): void {
    if (this.role !== 'employer') {
      throw new ForbiddenError('only the employer decides requests');
    }
  }
}
