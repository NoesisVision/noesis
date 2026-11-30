import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { Commands, LeaveRequests, Queries } from './leave-requests.ts';

/*
 * Someone in a process spec, in the role they play: `anna.do.file(period)`,
 * `marta.get.allRequests()`. The role is in the type, where the scanner
 * reads it as the actor of the step.
 */

/**
 * What someone acting as `Name` does to the application.
 * @noesis actingAs
 */
export interface Does<Name extends string> extends Commands {
  readonly actor: Name;
}

/**
 * What someone acting as `Name` sees of the application.
 * @noesis actingAs
 */
export interface Gets<Name extends string> extends Queries {
  readonly actor: Name;
}

/** A person acting as `Name`, on one application. */
export interface Actor<Name extends string> {
  readonly do: Does<Name>;
  readonly get: Gets<Name>;
}

/** `person`, acting as `name` on `app`. */
export function actor<const Name extends string>(
  app: LeaveRequests,
  person: PersonAggregate,
  name: Name,
): Actor<Name> {
  return {
    do: {
      actor: name,
      file: (period) => app.file(person, period),
      decide: (id, decision) => app.decide(person, id, decision),
      withdraw: (id) => app.withdraw(person, id),
      resubmit: (id, period) => app.resubmit(person, id, period),
    },
    get: {
      actor: name,
      ownRequests: () => app.ownRequests(person),
      allRequests: () => app.allRequests(person),
      allowance: () => app.allowance(person),
    },
  };
}
