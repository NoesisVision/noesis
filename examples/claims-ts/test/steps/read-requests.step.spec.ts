import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Queries } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { A_WEEK_IN_JULY, NEXT_WEEK } from '#test/support/days.ts';
import { cast } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
let anna: Actor<'Employee'>;
let piotr: Actor<'Employee'>;
let marta: Actor<'Employer'>;
beforeEach(() => {
  app = openLeaveRequests();
  ({ anna, piotr, marta } = cast(app));
});
afterEach(() => app.close());

behavior<Queries>('ownRequests', () => {
  rule.validation('an employee reads only their own requests', () => {
    scenario('lists none of another employee', async () => {
      await Given('a week Anna has filed', anna.do.file(NEXT_WEEK));

      const own = await When(
        'Piotr lists his requests',
        piotr.get.ownRequests(),
      );

      Then('he has none', () => {
        expect(done(own)).toEqual([]);
      });
    });
  });

  rule.computation('own requests read by their days, the earliest first', () => {
    scenario('lists March before July, whichever was filed first', async () => {
      await Given('a week in July Anna has filed', anna.do.file(A_WEEK_IN_JULY));
      await Given('a week in March she filed after it', anna.do.file(NEXT_WEEK));

      const own = await When('she lists her requests', anna.get.ownRequests());

      Then('March comes first', () => {
        expect(done(own).map((request) => request.from)).toEqual([
          '2026-03-09',
          '2026-07-06',
        ]);
      });
    });
  });
});

behavior<Queries>('allRequests', () => {
  rule.validation('only the employer reads every request', () => {
    scenario('refuses an employee', async () => {
      const all = await When(
        'Anna lists every request',
        anna.cannot.allRequests(),
      );

      Then('it is refused', () => {
        expect(all).toEqual(refused());
      });
    });
  });

  rule.computation('requests waiting for a decision come first', () => {
    scenario('lists a waiting request before an accepted earlier one', async () => {
      const march = done(
        await Given('a week in March Anna has filed', anna.do.file(NEXT_WEEK)),
      );
      await Given(
        "Marta's acceptance of it",
        marta.do.decide(march.id, { outcome: 'accepted' }),
      );
      await Given(
        'a week in July Piotr has filed, still waiting',
        piotr.do.file(A_WEEK_IN_JULY),
      );

      const all = await When(
        'Marta lists every request',
        marta.get.allRequests(),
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

behavior<Queries>('allowance', () => {
  rule.configuration('a year grants 26 days', () => {
    scenario('shows 26 days to an employee who asked for none', async () => {
      const allowance = await When(
        'Anna asks what she has left',
        anna.get.allowance(),
      );

      Then('26 are granted, none taken', () => {
        expect(done(allowance)).toEqual({ granted: 26, taken: 0, left: 26 });
      });
    });
  });

  rule.computation('waiting and accepted requests take their days', () => {
    scenario('takes the days of a waiting request', async () => {
      await Given('a week Anna has filed', anna.do.file(NEXT_WEEK));

      const allowance = await When(
        'she asks what she has left',
        anna.get.allowance(),
      );

      Then('5 are taken and 21 left', () => {
        expect(done(allowance)).toEqual({ granted: 26, taken: 5, left: 21 });
      });
    });

    scenario('takes none for a rejected request', async () => {
      const filed = done(
        await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)),
      );
      await Given(
        "Marta's rejection of it",
        marta.do.decide(filed.id, { outcome: 'rejected' }),
      );

      const allowance = await When(
        'Anna asks what she has left',
        anna.get.allowance(),
      );

      Then('all 26 are left', () => {
        expect(done(allowance).left).toBe(26);
      });
    });
  });
});
