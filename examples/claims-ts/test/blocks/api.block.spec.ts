import { beforeEach, expect } from 'bun:test';
import type * as api from '#backend/adapters/in/api/api.ts';
import { Given, Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { startWorld } from '#test/support/world.ts';

/*
 * What the HTTP surface alone decides: how a request says who it comes from,
 * and which status each refusal travels as. No other layer has these rules,
 * so they are no part of the contract the step specs are written against.
 */

let app: ReturnType<typeof startWorld>['app'];
beforeEach(() => {
  app = startWorld().app;
});

const json = (user: string | null, body: unknown): RequestInit => ({
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    ...(user === null ? {} : { 'x-user': user }),
  },
  body: JSON.stringify(body),
});

const nextWeek = { period: { from: '2026-03-09', to: '2026-03-13' } };

behavior<typeof api>('createApi', () => {
  rule.validation('a request says who it comes from', () => {
    scenario('answers 401 to a request that names nobody', async () => {
      const response = await When('a request is filed with no user', () =>
        app.request('/api/requests', json(null, nextWeek)),
      );

      Then('it is unauthenticated', () => {
        expect(response.status).toBe(401);
      });
    });

    scenario('answers 401 to a name the directory does not have', async () => {
      const response = await When('a request is filed as someone unknown', () =>
        app.request('/api/requests', json('nobody', nextWeek)),
      );

      Then('it is unauthenticated', () => {
        expect(response.status).toBe(401);
      });
    });

    scenario('lists who may sign in to anyone', async () => {
      const response = await When('the people are asked for with no user', () =>
        app.request('/api/people'),
      );

      Then('they are listed', async () => {
        expect(response.status).toBe(200);
        expect(await response.json()).toHaveLength(3);
      });
    });
  });

  rule.post('a refusal travels as a status of its own', () => {
    scenario('answers 422 with the codes of the rules a draft broke', async () => {
      const response = await When('Anna files a weekend', () =>
        app.request(
          '/api/requests',
          json('anna', { period: { from: '2026-03-14', to: '2026-03-15' } }),
        ),
      );

      Then('it is unprocessable, naming the rule', async () => {
        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({
          error: 'invalid',
          violations: ['no_working_day'],
        });
      });
    });

    scenario('answers 403 to an act the role may not do', async () => {
      const response = await When('Marta, the employer, files a week', () =>
        app.request('/api/requests', json('marta', nextWeek)),
      );

      Then('it is forbidden', () => {
        expect(response.status).toBe(403);
      });
    });

    scenario('answers 409 to days another request holds', async () => {
      await Given('a week Anna has filed', () =>
        app.request('/api/requests', json('anna', nextWeek)),
      );

      const response = await When('she files the same week again', () =>
        app.request('/api/requests', json('anna', nextWeek)),
      );

      Then('it is a conflict', () => {
        expect(response.status).toBe(409);
      });
    });

    scenario('answers 404 to a request that is not there', async () => {
      const response = await When('Marta decides a request nobody filed', () =>
        app.request(
          `/api/requests/${crypto.randomUUID()}/decision`,
          json('marta', { outcome: 'accepted' }),
        ),
      );

      Then('it is not found', () => {
        expect(response.status).toBe(404);
      });
    });
  });

  rule.validation('a body fits its schema', () => {
    scenario('answers 400 to a draft with no days', async () => {
      const response = await When('Anna files a body with no period', () =>
        app.request('/api/requests', json('anna', {})),
      );

      Then('it is malformed', () => {
        expect(response.status).toBe(400);
      });
    });
  });
});
