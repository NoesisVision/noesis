import { PersonAggregate, PersonIdVO } from './person.ts';

/**
 * Who may sign in. The demo has no identity provider: the people are fixed,
 * and signing in is saying which of them you are.
 * @noesis repository
 */
export interface PeopleDirectory {
  everyone(): readonly PersonAggregate[];
  find(id: string): PersonAggregate | undefined;
}

export const DEMO_PEOPLE: readonly PersonAggregate[] = [
  new PersonAggregate(PersonIdVO.of('anna'), 'Anna Nowak', 'employee'),
  new PersonAggregate(PersonIdVO.of('piotr'), 'Piotr Wiśniewski', 'employee'),
  new PersonAggregate(PersonIdVO.of('marta'), 'Marta Kowalska', 'employer'),
];
