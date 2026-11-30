import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/leave-requests.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { A_WEEK_IN_JULY, NEXT_WEEK } from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta, piotr } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

describe('ListOwnRequestsHandler.handle', () => {
  describe('validation: an employee reads only their own requests', () => {
    it('lists none of another employee', async () => {
      await Given('a week Anna has filed', () => app.file(anna, NEXT_WEEK));

      const own = await When('Piotr lists his requests', () =>
        app.ownRequests(piotr),
      );

      Then('he has none', () => {
        expect(done(own)).toEqual([]);
      });
    });
  });

  describe('computation: own requests read by their days, the earliest first', () => {
    it('lists March before July, whichever was filed first', async () => {
      await Given('a week in July, then a week in March, both filed by Anna', async () => {
        await app.file(anna, A_WEEK_IN_JULY);
        await app.file(anna, NEXT_WEEK);
      });

      const own = await When('she lists her requests', () =>
        app.ownRequests(anna),
      );

      Then('March comes first', () => {
        expect(done(own).map((request) => request.from)).toEqual([
          '2026-03-09',
          '2026-07-06',
        ]);
      });
    });
  });
});

describe('ListAllRequestsHandler.handle', () => {
  describe('validation: only the employer reads every request', () => {
    it('refuses an employee', async () => {
      const all = await When('Anna lists every request', () =>
        app.allRequests(anna),
      );

      Then('it is refused', () => {
        expect(all).toEqual(refused());
      });
    });
  });

  describe('computation: requests waiting for a decision come first', () => {
    it('lists a waiting request before an accepted earlier one', async () => {
      await Given('an accepted week in March and a waiting week in July', async () => {
        const march = done(await app.file(anna, NEXT_WEEK));
        await app.decide(marta, march.id, { outcome: 'accepted' });
        await app.file(piotr, A_WEEK_IN_JULY);
      });

      const all = await When('Marta lists every request', () =>
        app.allRequests(marta),
      );

      Then('the waiting one is first', () => {
        expect(done(all).map((request) => request.status)).toEqual([
          'submitted',
          'accepted',
        ]);
      });
    });
  });
});

describe('FindAllowanceHandler.handle', () => {
  describe('configuration: a year grants 26 days', () => {
    it('shows 26 days to an employee who asked for none', async () => {
      const allowance = await When('Anna asks what she has left', () =>
        app.allowance(anna),
      );

      Then('26 are granted, none taken', () => {
        expect(done(allowance)).toEqual({ granted: 26, taken: 0, left: 26 });
      });
    });
  });

  describe('computation: waiting and accepted requests take their days', () => {
    it('takes the days of a waiting request', async () => {
      await Given('a week Anna has filed', () => app.file(anna, NEXT_WEEK));

      const allowance = await When('she asks what she has left', () =>
        app.allowance(anna),
      );

      Then('5 are taken and 21 left', () => {
        expect(done(allowance)).toEqual({ granted: 26, taken: 5, left: 21 });
      });
    });

    it('takes none for a rejected request', async () => {
      await Given('a week Marta has rejected', async () => {
        const filed = done(await app.file(anna, NEXT_WEEK));
        await app.decide(marta, filed.id, { outcome: 'rejected' });
      });

      const allowance = await When('Anna asks what she has left', () =>
        app.allowance(anna),
      );

      Then('all 26 are left', () => {
        expect(done(allowance).left).toBe(26);
      });
    });
  });
});
