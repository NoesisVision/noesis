import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Commands } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  THIS_WEEK,
  TODAY_ALONE,
  TODAY_AND_TOMORROW,
  TODAY_TO_THURSDAY,
  TOMORROW,
} from '#test/support/days.ts';
import { cast } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
let anna: Actor<'Employee'>;
let marta: Actor<'Employer'>;
beforeEach(() => {
  app = openLeaveRequests();
  ({ anna, marta } = cast(app));
});
afterEach(() => app.close());

behavior<Commands>('takeOnDemand', () => {
  rule.stateChange('leave on demand is granted with no decision', () => {
    scenario('takes today off', async () => {
      const taken = await When(
        'Anna takes today on demand',
        anna.do.takeOnDemand(TODAY_ALONE),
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

  rule.validation('leave on demand begins the day it is taken', () => {
    scenario('refuses leave that begins tomorrow', async () => {
      const taken = await When(
        'Anna takes tomorrow on demand',
        anna.do.takeOnDemand(TOMORROW),
      );

      Then('it is refused for not beginning today', () => {
        expect(taken).toEqual(refused('on_demand_not_today'));
      });
    });
  });

  rule.configuration('a year gives four days on demand', () => {
    scenario('takes all four at once', async () => {
      const taken = await When(
        'Anna takes today to Thursday on demand',
        anna.do.takeOnDemand(TODAY_TO_THURSDAY),
      );

      Then('the four days are granted', () => {
        expect(done(taken)).toMatchObject({ days: 4, status: 'accepted' });
      });
    });

    scenario('refuses a fifth', async () => {
      const taken = await When(
        'Anna takes today to Friday on demand',
        anna.do.takeOnDemand(THIS_WEEK),
      );

      Then('it is refused for exceeding the days on demand', () => {
        expect(taken).toEqual(refused('on_demand_exceeded'));
      });
    });
  });

  rule.computation('days on demand come off the yearly allowance', () => {
    scenario('takes the day off the 26', async () => {
      await When(
        'Anna takes today on demand',
        anna.do.takeOnDemand(TODAY_ALONE),
      );

      await Then('1 is taken and 25 left', async () => {
        expect(done(await anna.get.allowance())).toEqual({
          granted: 26,
          taken: 1,
          left: 25,
        });
      });
    });
  });

  rule.coordination('leave on demand shares no day with another request', () => {
    scenario('refuses a day a waiting request holds', async () => {
      await Given(
        'today and tomorrow, which Anna has filed',
        anna.do.file(TODAY_AND_TOMORROW),
      );

      const taken = await When(
        'she takes today on demand',
        anna.do.takeOnDemand(TODAY_ALONE),
      );

      Then('it is refused', () => {
        expect(taken).toEqual(refused());
      });
    });
  });

  rule.validation('only an employee takes leave on demand', () => {
    scenario('refuses the employer', async () => {
      const taken = await When(
        'Marta, the employer, takes today on demand',
        marta.cannot.takeOnDemand(TODAY_ALONE),
      );

      Then('it is refused', () => {
        expect(taken).toEqual(refused());
      });
    });
  });

  rule.post('leave on demand is kept with who took it', () => {
    scenario('starts its history with the taking', async () => {
      const taken = await When(
        'Anna takes today on demand',
        anna.do.takeOnDemand(TODAY_ALONE),
      );

      Then('its history is the taking by Anna, and no decision', () => {
        expect(done(taken).history).toEqual([{ type: 'taken', by: 'anna' }]);
      });
    });
  });
});
