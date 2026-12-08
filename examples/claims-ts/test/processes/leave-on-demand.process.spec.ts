import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import { done, only, refused } from '#test/dsl/outcome.ts';
import { manualProcess, path, refusal } from '#test/dsl/process.ts';
import { Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  THIS_FRIDAY,
  THIS_WEEK,
  TODAY_ALONE,
  TODAY_TO_THURSDAY,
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

/**
 * An employee takes days off the day they begin, a few times a year, and
 * the employer learns of it: there is nothing to decide.
 */
manualProcess('Take leave on demand', () => {
  /** Something came up this morning. */
  path('take today off', async () => {
    const taken = done(
      await When('Anna takes today on demand', anna.do.takeOnDemand(TODAY_ALONE)),
    );
    Then('the day is hers at once, with no decision to wait for', () => {
      expect(taken).toMatchObject({ kind: 'on_demand', status: 'accepted' });
    });

    const all = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then('she sees Anna is away today, on demand', () => {
      expect(only(all)).toMatchObject({
        id: taken.id,
        employee: 'anna',
        kind: 'on_demand',
        from: '2026-03-02',
        to: '2026-03-02',
        status: 'accepted',
      });
    });

    const left = done(
      await When('Anna checks what she has left', anna.get.allowance()),
    );
    Then('the day is taken off her 26 days', () => {
      expect(left).toEqual({ granted: 26, taken: 1, left: 25 });
    });
  });

  /** A year gives four days on demand; the rest is asked for the usual way. */
  path('need more days than a year gives on demand', async () => {
    const whole = await When(
      'Anna takes the whole week on demand',
      anna.do.takeOnDemand(THIS_WEEK),
    );
    Then('it is refused: a year gives four such days', () => {
      expect(whole).toEqual(refused('on_demand_exceeded'));
    });

    const four = done(
      await When(
        'she takes today to Thursday',
        anna.do.takeOnDemand(TODAY_TO_THURSDAY),
      ),
    );
    Then('the four days are hers', () => {
      expect(four).toMatchObject({ days: 4, status: 'accepted' });
    });

    const friday = done(
      await When(
        'she files the Friday as an ordinary request',
        anna.do.file(THIS_FRIDAY),
      ),
    );
    Then('it waits for the employer', () => {
      expect(friday).toMatchObject({ kind: 'planned', status: 'submitted' });
    });
  });

  /** What the employer does not get to do. */
  refusal('the employer takes leave on demand', async () => {
    const taken = await When(
      'Marta takes today for herself',
      marta.cannot.takeOnDemand(TODAY_ALONE),
    );
    Then('the application has no such thing for her', () => {
      expect(taken).toEqual(refused());
    });
  });
});
