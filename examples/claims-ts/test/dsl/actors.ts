import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import { ROLES } from './leave-requests.ts';
import type {
  Commands,
  LeaveRequests,
  Open,
  Queries,
  RoleName,
} from './leave-requests.ts';
import { Step } from './process.ts';

/*
 * Someone in a process spec, in the role they play: `anna.do.file(period)`,
 * `marta.get.allRequests()`. The role is in the type, where the scanner
 * reads it as the actor of the step, and it says what they may call: `do`
 * and `get` hold the interactions open to the role (`ROLES`), `cannot` the
 * rest, for a refusal to try.
 */

/**
 * What someone acting as `Name` does to the application.
 * @noesis actingAs
 */
export type Does<Name extends RoleName> = { readonly actor: Name } & Pick<
  Commands,
  Extract<Open<Name>, keyof Commands>
>;

/**
 * What someone acting as `Name` sees of the application.
 * @noesis actingAs
 */
export type Gets<Name extends RoleName> = { readonly actor: Name } & Pick<
  Queries,
  Extract<Open<Name>, keyof Queries>
>;

/**
 * What the application does not let someone acting as `Name` do or see.
 * @noesis actingAs
 */
export type Cannot<Name extends RoleName> = { readonly actor: Name } & Omit<
  Commands & Queries,
  Open<Name>
>;

/** A person acting as `Name`, on one application. */
export interface Actor<Name extends RoleName> {
  readonly do: Does<Name>;
  readonly get: Gets<Name>;
  readonly cannot: Cannot<Name>;
}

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

  const step = <Answer>(member: string, take: () => Promise<Answer>) =>
    new Step(name, member, take);

  const commands: Commands = {
    file: (period) => step('file', () => app.file(person, period)),
    decide: (id, decision) =>
      step('decide', () => app.decide(person, id, decision)),
    withdraw: (id) => step('withdraw', () => app.withdraw(person, id)),
    resubmit: (id, period) =>
      step('resubmit', () => app.resubmit(person, id, period)),
  };
  const queries: Queries = {
    ownRequests: () => step('ownRequests', () => app.ownRequests(person)),
    allRequests: () => step('allRequests', () => app.allRequests(person)),
    allowance: () => step('allowance', () => app.allowance(person)),
  };

  const open = new Set<string>(may);
  const those = (members: object, wanted: boolean) => ({
    actor: name,
    ...Object.fromEntries(
      Object.entries(members).filter(
        ([member]) => open.has(member) === wanted,
      ),
    ),
  });

  // The members are picked by name at runtime, as the types pick them.
  return {
    do: those(commands, true),
    get: those(queries, true),
    cannot: those({ ...commands, ...queries }, false),
  } as Actor<Name>;
}
