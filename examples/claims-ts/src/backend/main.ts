import { FixedPeopleDirectory } from '#backend/adapters/out/memory/fixed-people.ts';
import { InMemoryRequestsRepository } from '#backend/adapters/out/memory/in-memory-requests.ts';
import { createApp } from '#backend/boot/app.ts';
import { createServices } from '#backend/boot/services.ts';
import { DEMO_PEOPLE } from '#backend/core/access/domain/people.ts';
import { systemClock } from '#backend/core/shared/domain/clock.ts';
import page from '../ui/index.html';

const services = createServices({
  requestsRepo: new InMemoryRequestsRepository(),
  clock: systemClock,
});
const app = createApp({
  ...services,
  peopleRepo: new FixedPeopleDirectory(DEMO_PEOPLE),
});

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  routes: {
    '/': page,
    '/api/*': (request) => app.fetch(request),
  },
});

console.log(`claims-ts listening on ${server.url}`);
