import type { PeopleDirectory } from '#backend/core/access/domain/people.ts';
import type { PersonAggregate } from '#backend/core/access/domain/person.ts';

/** @noesis outAdapter */
export class FixedPeopleDirectory implements PeopleDirectory {
  private readonly people: readonly PersonAggregate[];

  constructor(people: readonly PersonAggregate[]) {
    this.people = people;
  }

  everyone(): readonly PersonAggregate[] {
    return this.people;
  }

  find(id: string): PersonAggregate | undefined {
    return this.people.find((person) => person.id.value === id);
  }
}
