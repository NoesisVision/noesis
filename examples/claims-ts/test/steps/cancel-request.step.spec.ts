import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { NEXT_WEEK, TODAY_AND_TOMORROW } from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta, piotr } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

const waiting = async () => done(await app.file(anna, NEXT_WEEK));

const granted = async (period: DateRangeInput = NEXT_WEEK) => {
  const filed = done(await app.file(anna, period));
  return done(await app.decide(marta, filed.id, { outcome: 'accepted' }));
};

describe('CancelRequestHandler.handle', () => {
  describe('state_change: an employee gives back leave already granted', () => {
    it('cancels an accepted request', async () => {
      const request = await Given('a week Marta has accepted', granted);

      const cancelled = await When('Anna cancels it', () =>
        app.cancel(anna, request.id),
      );

      Then('it is cancelled', () => {
        expect(done(cancelled).status).toBe('cancelled');
      });
    });
  });

  describe('validation: leave is cancelled before its first day', () => {
    it('refuses leave that begins today', async () => {
      const request = await Given('today and tomorrow, which Marta has accepted', () =>
        granted(TODAY_AND_TOMORROW),
      );

      const cancelled = await When('Anna cancels it', () =>
        app.cancel(anna, request.id),
      );

      Then('it is refused as already begun', () => {
        expect(cancelled).toEqual(refused('leave_started'));
      });
    });
  });

  describe('validation: only its employee cancels leave', () => {
    it('refuses another employee', async () => {
      const request = await Given('a week Marta has accepted', granted);

      const cancelled = await When('Piotr cancels it', () =>
        app.cancel(piotr, request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });

    it('refuses the employer', async () => {
      const request = await Given('a week Marta has accepted', granted);

      const cancelled = await When('Marta cancels it', () =>
        app.cancel(marta, request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });
  });

  describe('coordination: only granted leave is cancelled', () => {
    it('refuses to cancel a request still waiting', async () => {
      const request = await Given('a week Anna has filed', waiting);

      const cancelled = await When('she cancels it before any answer', () =>
        app.cancel(anna, request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });
  });

  describe('post: cancelled leave gives its days back', () => {
    it('leaves the whole allowance again', async () => {
      const request = await Given('a week Marta has accepted', granted);

      await When('Anna cancels it', () => app.cancel(anna, request.id));

      await Then('she has all 26 days left', async () => {
        expect(done(await app.allowance(anna)).left).toBe(26);
      });
    });

    it('frees the days to be asked for again', async () => {
      const request = await Given('a week Marta has accepted', granted);

      await When('Anna cancels it', () => app.cancel(anna, request.id));

      await Then('she can file the same week anew', async () => {
        expect(done(await app.file(anna, NEXT_WEEK)).status).toBe('submitted');
      });
    });
  });

  describe('post: a cancellation is kept with who made it', () => {
    it('keeps the cancellation after the acceptance', async () => {
      const request = await Given('a week Marta has accepted', granted);

      const cancelled = await When('Anna cancels it', () =>
        app.cancel(anna, request.id),
      );

      Then('its history ends with the cancellation by Anna', () => {
        expect(done(cancelled).history).toEqual([
          { type: 'filed', by: 'anna' },
          { type: 'accepted', by: 'marta' },
          { type: 'cancelled', by: 'anna' },
        ]);
      });
    });
  });
});
