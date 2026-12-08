import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { RequestView } from '#test/contract/leave-requests.ts';
import { done, only, refused } from '#test/dsl/outcome.ts';
import { manualProcess, path, refusal } from '#test/dsl/process.ts';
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

/** The one request of that employee among those the employer was shown. */
const theOneOf = (shown: readonly RequestView[], employee: string) =>
  only(shown.filter((request) => request.employee === employee));

/*
 * The employer's side of `Take leave` (leave.process.spec.ts), as work of
 * its own: the same two steps, looking and deciding, taken for several
 * employees in one sitting.
 */

/** The employer goes through what the employees asked for, and answers each. */
manualProcess('Settle the waiting requests', () => {
  /** Two employees wait; the employer can spare one of them. */
  path('accept one request and reject another', async () => {
    await Given(
      'a week in July, which Anna has filed',
      anna.do.file(A_WEEK_IN_JULY),
    );
    await Given('next week, which Piotr has filed', piotr.do.file(NEXT_WEEK));

    const inbox = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then('both wait, the earliest days first', () => {
      expect(inbox).toMatchObject([
        { employee: 'piotr', status: 'submitted' },
        { employee: 'anna', status: 'submitted' },
      ]);
    });

    const accepted = done(
      await When(
        "Marta accepts Piotr's",
        marta.do.decide(theOneOf(inbox, 'piotr').id, { outcome: 'accepted' }),
      ),
    );
    Then('his days are granted', () => {
      expect(accepted.status).toBe('accepted');
    });

    const rejected = done(
      await When(
        "Marta rejects Anna's, saying why",
        marta.do.decide(theOneOf(inbox, 'anna').id, {
          outcome: 'rejected',
          note: 'The whole team is needed in July',
        }),
      ),
    );
    Then('hers is refused for good', () => {
      expect(rejected.status).toBe('rejected');
    });

    const after = done(
      await When('Marta looks again', marta.get.allRequests()),
    );
    Then('nothing waits for her', () => {
      expect(after.map((request) => request.status).toSorted()).toEqual([
        'accepted',
        'rejected',
      ]);
    });
  });

  /** Nobody has asked for anything. */
  path('find nothing waiting', async () => {
    const inbox = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then('there is none', () => {
      expect(inbox).toEqual([]);
    });
  });

  /** What an employee does not get to do. */
  refusal('an employee decides their own request', async () => {
    const filed = done(
      await Given('next week, which Anna has filed', anna.do.file(NEXT_WEEK)),
    );

    const decided = await When(
      'Anna accepts it herself',
      anna.cannot.decide(filed.id, { outcome: 'accepted' }),
    );
    Then('the application has no such thing for her', () => {
      expect(decided).toEqual(refused());
    });
  });

  refusal('an employee reads every request', async () => {
    const all = await When(
      "Piotr looks at everyone's requests",
      piotr.cannot.allRequests(),
    );
    Then('the application has no such thing for him', () => {
      expect(all).toEqual(refused());
    });
  });
});
