import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/leave-requests.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { NEXT_WEEK } from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta, piotr } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

const waiting = async () => done(await app.file(anna, NEXT_WEEK));

describe('DecideRequestHandler.handle', () => {
  describe('state_change: the employer settles a waiting request', () => {
    it('accepts it', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Marta accepts it', () =>
        app.decide(marta, request.id, { outcome: 'accepted' }),
      );

      Then('it is accepted', () => {
        expect(done(decided).status).toBe('accepted');
      });
    });

    it('rejects it', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Marta rejects it', () =>
        app.decide(marta, request.id, { outcome: 'rejected' }),
      );

      Then('it is rejected', () => {
        expect(done(decided).status).toBe('rejected');
      });
    });
  });

  describe('state_change: a request sent back waits for its employee', () => {
    it('sends it back with what to correct', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Marta sends it back, naming the reason', () =>
        app.decide(marta, request.id, {
          outcome: 'returned',
          note: 'The audit is that week',
        }),
      );

      Then('it is returned', () => {
        expect(done(decided).status).toBe('returned');
      });
    });
  });

  describe('validation: sending a request back says what to correct', () => {
    it('refuses to send back without a note', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Marta sends it back with no note', () =>
        app.decide(marta, request.id, { outcome: 'returned' }),
      );

      Then('it is refused for the missing note', () => {
        expect(decided).toEqual(refused('note_required'));
      });
    });
  });

  describe('validation: only the employer decides a request', () => {
    it('refuses another employee', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Piotr, an employee, accepts it', () =>
        app.decide(piotr, request.id, { outcome: 'accepted' }),
      );

      Then('it is refused', () => {
        expect(decided).toEqual(refused());
      });
    });
  });

  describe('coordination: a request is settled once', () => {
    it('refuses to decide a request already accepted', async () => {
      const request = await Given('a week Marta has accepted', async () => {
        const filed = await waiting();
        await app.decide(marta, filed.id, { outcome: 'accepted' });
        return filed;
      });

      const again = await When('she rejects it afterwards', () =>
        app.decide(marta, request.id, { outcome: 'rejected' }),
      );

      Then('the second decision is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });

  describe('post: a decision is kept with who made it', () => {
    it('keeps the acceptance after the filing', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const decided = await When('Marta accepts it', () =>
        app.decide(marta, request.id, { outcome: 'accepted' }),
      );

      Then('its history is the filing by Anna, then the acceptance by Marta', () => {
        expect(done(decided).history).toEqual([
          { type: 'filed', by: 'anna' },
          { type: 'accepted', by: 'marta' },
        ]);
      });
    });
  });
});
