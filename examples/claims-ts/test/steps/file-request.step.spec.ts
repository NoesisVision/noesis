import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/leave-requests.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEKEND,
  LAST_WEEK,
  NEXT_WEEK,
  OVER_A_WEEKEND,
  TWO_MONTHS,
} from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

describe('FileRequestHandler.handle', () => {
  describe('state_change: a filed request waits for the employer', () => {
    it('files a working week', async () => {
      const filed = await When('Anna files Monday to Friday of next week', () =>
        app.file(anna, NEXT_WEEK),
      );

      Then('it is submitted in her name for those days', () => {
        expect(done(filed)).toMatchObject({
          employee: 'anna',
          from: '2026-03-09',
          to: '2026-03-13',
          status: 'submitted',
        });
      });
    });
  });

  describe('computation: a request counts its working days', () => {
    it('counts five days in a working week', async () => {
      const filed = await When('Anna files Monday to Friday', () =>
        app.file(anna, NEXT_WEEK),
      );

      Then('it holds five days', () => {
        expect(done(filed).days).toBe(5);
      });
    });

    it('leaves out the weekend in the middle', async () => {
      const filed = await When('Anna files Thursday to the Tuesday after', () =>
        app.file(anna, OVER_A_WEEKEND),
      );

      Then('it holds four days', () => {
        expect(done(filed).days).toBe(4);
      });
    });
  });

  describe('validation: the days lie ahead and hold a working day', () => {
    it('refuses days already past', async () => {
      const filed = await When('Anna files last week', () =>
        app.file(anna, LAST_WEEK),
      );

      Then('it is refused as past', () => {
        expect(filed).toEqual(refused('period_in_past'));
      });
    });

    it('refuses a weekend', async () => {
      const filed = await When('Anna files a Saturday and Sunday', () =>
        app.file(anna, A_WEEKEND),
      );

      Then('it is refused for holding no working day', () => {
        expect(filed).toEqual(refused('no_working_day'));
      });
    });

    it('refuses an end before the start', async () => {
      const filed = await When('Anna files Friday back to Monday', () =>
        app.file(anna, { from: NEXT_WEEK.to, to: NEXT_WEEK.from }),
      );

      Then('it is refused as reversed', () => {
        expect(filed).toEqual(refused('period_reversed'));
      });
    });
  });

  describe('validation: a request stays within the yearly allowance', () => {
    it('refuses more days than are left', async () => {
      const filed = await When('Anna files the whole of April and May', () =>
        app.file(anna, TWO_MONTHS),
      );

      Then('it is refused for exceeding what she has left', () => {
        expect(filed).toEqual(refused('allowance_exceeded'));
      });
    });
  });

  describe('coordination: two requests of one employee share no day', () => {
    it('refuses days a waiting request holds', async () => {
      await Given('a week Anna has filed', () => app.file(anna, NEXT_WEEK));

      const again = await When('she files days that run into it', () =>
        app.file(anna, OVER_A_WEEKEND),
      );

      Then('the second request is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });

  describe('validation: only an employee files a request', () => {
    it('refuses the employer', async () => {
      const filed = await When('Marta, the employer, files a week', () =>
        app.file(marta, NEXT_WEEK),
      );

      Then('it is refused', () => {
        expect(filed).toEqual(refused());
      });
    });
  });
});
