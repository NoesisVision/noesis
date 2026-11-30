import { PrincipalVO } from './principal.ts';

/** @noesis valueObject */
export class PersonIdVO {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static of(value: string): PersonIdVO {
    if (value.length === 0) throw new RangeError('A person id is never empty');
    return new PersonIdVO(value);
  }

  equals(other: PersonIdVO): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}

/**
 * employee: files leave requests and reads their own. employer: decides the
 * requests of every employee.
 */
export type Role = 'employee' | 'employer';

/** A person as they travel and are stored: plain data. */
export interface PersonSnapshot {
  id: string;
  name: string;
  role: Role;
}

/**
 * Someone who uses the application, in the one role they hold.
 * @noesis aggregate
 */
export class PersonAggregate {
  readonly id: PersonIdVO;
  readonly name: string;
  readonly role: Role;

  constructor(id: PersonIdVO, name: string, role: Role) {
    if (name.length === 0) throw new RangeError('A person has a name');
    this.id = id;
    this.name = name;
    this.role = role;
  }

  /** The person as the use cases see them once signed in: an id and a role. */
  asPrincipal(): PrincipalVO {
    return new PrincipalVO(this.id, this.role);
  }

  snapshot(): PersonSnapshot {
    return { id: this.id.value, name: this.name, role: this.role };
  }
}
