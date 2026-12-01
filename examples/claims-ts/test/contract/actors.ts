import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import { actor as acting } from '#test/dsl/actors.ts';
import type { Actor as Acting } from '#test/dsl/actors.ts';
import { ROLES } from './leave-requests.ts';
import type {
  Commands,
  LeaveRequests,
  Open,
  Queries,
  RoleName,
} from './leave-requests.ts';

/*
 * The people of a process spec about leave requests: the DSL's actor
 * (`test/dsl/actors.ts`) over this contract's commands, queries and roles,
 * each interaction carried out by a driver as that person.
 */

/** A person acting as `Name` on the leave requests. */
export type Actor<Name extends RoleName> = Acting<
  Name,
  Commands,
  Queries,
  Open<Name>
>;

/** `person`, acting as `name` on `app`: the role must be the one they hold. */
export function actor<const Name extends RoleName>(
  app: LeaveRequests,
  person: PersonAggregate,
  name: Name,
): Actor<Name> {
  const { role, may } = ROLES[name];
  if (person.role !== role) {
    throw new Error(
      `${person.name} is the ${person.role}, and cannot act as ${name}`,
    );
  }

  return acting<Name, Commands, Queries, Open<Name>>(
    name,
    may,
    {
      file: (period) => app.file(person, period),
      takeOnDemand: (period) => app.takeOnDemand(person, period),
      decide: (id, decision) => app.decide(person, id, decision),
      withdraw: (id) => app.withdraw(person, id),
      resubmit: (id, period) => app.resubmit(person, id, period),
      cancel: (id) => app.cancel(person, id),
    },
    {
      ownRequests: () => app.ownRequests(person),
      allRequests: () => app.allRequests(person),
      allowance: () => app.allowance(person),
    },
  );
}
