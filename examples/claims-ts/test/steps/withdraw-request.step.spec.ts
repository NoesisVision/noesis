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

describe('WithdrawRequestHandler.handle', () => {
  describe('state_change: an employee takes back a request not yet settled', () => {
    it('withdraws a waiting request', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const withdrawn = await When('she withdraws it', () =>
        app.withdraw(anna, request.id),
      );

      Then('it is withdrawn', () => {
        expect(done(withdrawn).status).toBe('withdrawn');
      });
    });
  });

  describe('validation: only its employee withdraws a request', () => {
    it('refuses another employee', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const withdrawn = await When('Piotr withdraws it', () =>
        app.withdraw(piotr, request.id),
      );

      Then('it is refused', () => {
        expect(withdrawn).toEqual(refused());
      });
    });
  });

  describe('coordination: a settled request stays settled', () => {
    it('refuses to withdraw an accepted request', async () => {
      const request = await Given('a week Marta has accepted', async () => {
        const filed = await waiting();
        await app.decide(marta, filed.id, { outcome: 'accepted' });
        return filed;
      });

      const withdrawn = await When('Anna withdraws it', () =>
        app.withdraw(anna, request.id),
      );

      Then('it is refused', () => {
        expect(withdrawn).toEqual(refused());
      });
    });
  });

  describe('post: a withdrawn request gives its days back', () => {
    it('leaves the whole allowance again', async () => {
      const request = await Given('a week Anna has filed', waiting);

      await When('she withdraws it', () => app.withdraw(anna, request.id));

      await Then('she has all 26 days left', async () => {
        expect(done(await app.allowance(anna)).left).toBe(26);
      });
    });
  });
});
