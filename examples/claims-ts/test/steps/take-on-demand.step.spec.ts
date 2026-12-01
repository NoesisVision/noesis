import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/outcome.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  THIS_WEEK,
  TODAY_ALONE,
  TODAY_AND_TOMORROW,
  TODAY_TO_THURSDAY,
  TOMORROW,
} from '#test/support/days.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { anna, marta } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

describe('TakeOnDemandHandler.handle', () => {
  describe('state_change: leave on demand is granted with no decision', () => {
    it('takes today off', async () => {
      const taken = await When('Anna takes today on demand', () =>
        app.takeOnDemand(anna, TODAY_ALONE),
      );

      Then('it is accepted in her name, on demand, for the one day', () => {
        expect(done(taken)).toMatchObject({
          employee: 'anna',
          kind: 'on_demand',
          from: '2026-03-02',
          to: '2026-03-02',
          days: 1,
          status: 'accepted',
        });
      });
    });
  });

  describe('validation: leave on demand begins the day it is taken', () => {
    it('refuses leave that begins tomorrow', async () => {
      const taken = await When('Anna takes tomorrow on demand', () =>
        app.takeOnDemand(anna, TOMORROW),
      );

      Then('it is refused for not beginning today', () => {
        expect(taken).toEqual(refused('on_demand_not_today'));
      });
    });
  });

  describe('configuration: a year gives four days on demand', () => {
    it('takes all four at once', async () => {
      const taken = await When('Anna takes today to Thursday on demand', () =>
        app.takeOnDemand(anna, TODAY_TO_THURSDAY),
      );

      Then('the four days are granted', () => {
        expect(done(taken)).toMatchObject({ days: 4, status: 'accepted' });
      });
    });

    it('refuses a fifth', async () => {
      const taken = await When('Anna takes today to Friday on demand', () =>
        app.takeOnDemand(anna, THIS_WEEK),
      );

      Then('it is refused for exceeding the days on demand', () => {
        expect(taken).toEqual(refused('on_demand_exceeded'));
      });
    });
  });

  describe('computation: days on demand come off the yearly allowance', () => {
    it('takes the day off the 26', async () => {
      await Given('today, which Anna has taken on demand', () =>
        app.takeOnDemand(anna, TODAY_ALONE),
      );

      const allowance = await When('she asks what she has left', () =>
        app.allowance(anna),
      );

      Then('1 is taken and 25 left', () => {
        expect(done(allowance)).toEqual({ granted: 26, taken: 1, left: 25 });
      });
    });
  });

  describe('coordination: leave on demand shares no day with another request', () => {
    it('refuses a day a waiting request holds', async () => {
      await Given('today and tomorrow, which Anna has filed', () =>
        app.file(anna, TODAY_AND_TOMORROW),
      );

      const taken = await When('she takes today on demand', () =>
        app.takeOnDemand(anna, TODAY_ALONE),
      );

      Then('it is refused', () => {
        expect(taken).toEqual(refused());
      });
    });
  });

  describe('validation: only an employee takes leave on demand', () => {
    it('refuses the employer', async () => {
      const taken = await When('Marta, the employer, takes today on demand', () =>
        app.takeOnDemand(marta, TODAY_ALONE),
      );

      Then('it is refused', () => {
        expect(taken).toEqual(refused());
      });
    });
  });

  describe('post: leave on demand is kept with who took it', () => {
    it('starts its history with the taking', async () => {
      const taken = await When('Anna takes today on demand', () =>
        app.takeOnDemand(anna, TODAY_ALONE),
      );

      Then('its history is the taking by Anna, and no decision', () => {
        expect(done(taken).history).toEqual([{ type: 'taken', by: 'anna' }]);
      });
    });
  });
});
