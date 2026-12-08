import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Commands } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEKEND,
  LAST_WEEK,
  NEXT_WEEK,
  OVER_A_WEEKEND,
  TWO_MONTHS,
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

behavior<Commands>('file', () => {
  rule.stateChange('a filed request waits for the employer', () => {
    scenario('files a working week', async () => {
      const filed = await When(
        'Anna files Monday to Friday of next week',
        anna.do.file(NEXT_WEEK),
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

  rule.computation('a request counts its working days', () => {
    scenario('counts five days in a working week', async () => {
      const filed = await When(
        'Anna files Monday to Friday',
        anna.do.file(NEXT_WEEK),
      );

      Then('it holds five days', () => {
        expect(done(filed).days).toBe(5);
      });
    });

    scenario('leaves out the weekend in the middle', async () => {
      const filed = await When(
        'Anna files Thursday to the Tuesday after',
        anna.do.file(OVER_A_WEEKEND),
      );

      Then('it holds four days', () => {
        expect(done(filed).days).toBe(4);
      });
    });
  });

  rule.validation('the days lie ahead and hold a working day', () => {
    scenario('refuses days already past', async () => {
      const filed = await When('Anna files last week', anna.do.file(LAST_WEEK));

      Then('it is refused as past', () => {
        expect(filed).toEqual(refused('period_in_past'));
      });
    });

    scenario('refuses a weekend', async () => {
      const filed = await When(
        'Anna files a Saturday and Sunday',
        anna.do.file(A_WEEKEND),
      );

      Then('it is refused for holding no working day', () => {
        expect(filed).toEqual(refused('no_working_day'));
      });
    });

    scenario('refuses an end before the start', async () => {
      const filed = await When(
        'Anna files Friday back to Monday',
        anna.do.file({ from: NEXT_WEEK.to, to: NEXT_WEEK.from }),
      );

      Then('it is refused as reversed', () => {
        expect(filed).toEqual(refused('period_reversed'));
      });
    });
  });

  rule.validation('a request stays within the yearly allowance', () => {
    scenario('refuses more days than are left', async () => {
      const filed = await When(
        'Anna files the whole of April and May',
        anna.do.file(TWO_MONTHS),
      );

      Then('it is refused for exceeding what she has left', () => {
        expect(filed).toEqual(refused('allowance_exceeded'));
      });
    });
  });

  rule.coordination('two requests of one employee share no day', () => {
    scenario('refuses days a waiting request holds', async () => {
      await Given('a week Anna has filed', anna.do.file(NEXT_WEEK));

      const again = await When(
        'she files days that run into it',
        anna.do.file(OVER_A_WEEKEND),
      );

      Then('the second request is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });

  rule.validation('only an employee files a request', () => {
    scenario('refuses the employer', async () => {
      const filed = await When(
        'Marta, the employer, files a week',
        marta.cannot.file(NEXT_WEEK),
      );

      Then('it is refused', () => {
        expect(filed).toEqual(refused());
      });
    });
  });
});
