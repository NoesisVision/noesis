import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/leave-requests.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { A_WEEKEND, NEXT_WEEK, OVER_A_WEEKEND } from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

const waiting = async () => done(await app.file(anna, NEXT_WEEK));

const sentBack = async () => {
  const filed = await waiting();
  await app.decide(marta, filed.id, {
    outcome: 'returned',
    note: 'The audit is that week',
  });
  return filed;
};

describe('ResubmitRequestHandler.handle', () => {
  describe('state_change: a corrected request waits for the employer again', () => {
    it('sends it again with other days', async () => {
      const request = await Given('a week Marta has sent back', sentBack);

      const again = await When('Anna sends it again for other days', () =>
        app.resubmit(anna, request.id, OVER_A_WEEKEND),
      );

      Then('it is submitted for the new days, counted anew', () => {
        expect(done(again)).toMatchObject({
          id: request.id,
          status: 'submitted',
          from: '2026-03-12',
          to: '2026-03-17',
          days: 4,
        });
      });
    });
  });

  describe('validation: corrected days meet the rules of filing', () => {
    it('refuses a weekend', async () => {
      const request = await Given('a week Marta has sent back', sentBack);

      const again = await When('Anna sends it again for a weekend', () =>
        app.resubmit(anna, request.id, A_WEEKEND),
      );

      Then('it is refused for holding no working day', () => {
        expect(again).toEqual(refused('no_working_day'));
      });
    });
  });

  describe('coordination: only a request sent back is sent again', () => {
    it('refuses to send a waiting request again', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const again = await When('she sends it again before any answer', () =>
        app.resubmit(anna, request.id, OVER_A_WEEKEND),
      );

      Then('it is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });
});
