import { FixedPeopleDirectory } from '#backend/adapters/out/memory/fixed-people.ts';
import { InMemoryRequestsRepository } from '#backend/adapters/out/memory/in-memory-requests.ts';
import { createApp } from '#backend/boot/app.ts';
import { createServices } from '#backend/boot/services.ts';
import { DEMO_PEOPLE } from '#backend/core/access/domain/people.ts';
import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import { fixedClock } from '#backend/core/shared/domain/clock.ts';
import { actor } from '#test/contract/actors.ts';
import type { LeaveRequests } from '#test/contract/leave-requests.ts';

/** The instant every spec runs at: Monday 2 March 2026. */
export const NOW = '2026-03-02T09:00:00.000Z';
export const TODAY = '2026-03-02';

/** The backend as `main.ts` composes it, on an empty store and a stopped clock. */
export function startWorld() {
  const services = createServices({
    requestsRepo: new InMemoryRequestsRepository(),
    clock: fixedClock(NOW),
  });
  const app = createApp({
    ...services,
    peopleRepo: new FixedPeopleDirectory(DEMO_PEOPLE),
  });
  return { services, app };
}

function who(id: string): PersonAggregate {
  const person = DEMO_PEOPLE.find((candidate) => candidate.id.value === id);
  if (person === undefined) throw new Error(`The demo has no ${id}`);
  return person;
}

export const anna = who('anna');
export const piotr = who('piotr');
export const marta = who('marta');

/** The people of the demo, each in their role, acting on `app`. */
export function cast(app: LeaveRequests) {
  return {
    anna: actor(app, anna, 'Employee'),
    piotr: actor(app, piotr, 'Employee'),
    marta: actor(app, marta, 'Employer'),
  };
}
