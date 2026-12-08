import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import { done, only, refused } from '#test/dsl/outcome.ts';
import { manualProcess, path, refusal } from '#test/dsl/process.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEK_IN_JULY,
  NEXT_WEEK,
  THE_WEEK_AFTER,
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

/*
 * A process is work in which someone meets the application more than once
 * and decides each next step themselves. Each path is one way through it.
 * A `When` is one interaction, by the person who makes it, and what they
 * call names the step and the behavior it reaches; a `Given` is such a step
 * taken before the path's own begin. A `Then` is what that person reads
 * afterwards: what it asks of the application is a check, and no step.
 *
 * What a person acts on is what they have seen: Marta decides the request
 * her inbox showed her, not the one the spec knows Anna filed.
 */

/** A leg: where two of the paths start, told once. */
async function annaFilesAWeekInJuly() {
  return done(
    await When('Anna files a week in July', anna.do.file(A_WEEK_IN_JULY)),
  );
}

/** An employee takes days off, and the employer has the last word. */
manualProcess('Take leave', () => {
  /** The employer grants the days asked for. */
  path('take a vacation', async () => {
    const filed = await annaFilesAWeekInJuly();
    Then('it waits for the employer', () => {
      expect(filed.status).toBe('submitted');
    });

    const inbox = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then("Anna's is the one waiting", () => {
      expect(inbox).toMatchObject([
        { id: filed.id, employee: 'anna', status: 'submitted' },
      ]);
    });

    const decided = done(
      await When(
        'Marta accepts it',
        marta.do.decide(only(inbox).id, { outcome: 'accepted' }),
      ),
    );
    Then('the days are granted', () => {
      expect(decided.status).toBe('accepted');
    });

    const left = done(
      await When('Anna checks what she has left', anna.get.allowance()),
    );
    Then('the week is taken off her 26 days', () => {
      expect(left).toEqual({ granted: 26, taken: 5, left: 21 });
    });
  });

  /** The employer cannot spare the days asked for; the employee picks others. */
  path('correct a request the employer sent back', async () => {
    const filed = await annaFilesAWeekInJuly();

    const returned = done(
      await When(
        'Marta sends it back, naming the reason',
        marta.do.decide(filed.id, {
          outcome: 'returned',
          note: 'Two people are away that week',
        }),
      ),
    );
    Then('it waits for Anna to correct it', () => {
      expect(returned.status).toBe('returned');
    });

    const again = done(
      await When(
        'Anna sends it again for the week after',
        anna.do.resubmit(filed.id, THE_WEEK_AFTER),
      ),
    );
    Then('it waits for the employer with the new days', () => {
      expect(again).toMatchObject({
        status: 'submitted',
        from: '2026-07-13',
        to: '2026-07-17',
      });
    });

    const decided = done(
      await When(
        'Marta accepts it',
        marta.do.decide(returned.id, { outcome: 'accepted' }),
      ),
    );
    Then('the request is accepted, its whole story kept', () => {
      expect(decided).toMatchObject({
        status: 'accepted',
        history: [
          { type: 'filed', by: 'anna' },
          { type: 'returned', by: 'marta' },
          { type: 'resubmitted', by: 'anna' },
          { type: 'accepted', by: 'marta' },
        ],
      });
    });
  });

  /** Plans change before the employer has answered. */
  path('change plans before the employer answers', async () => {
    const first = done(
      await Given('next week, which Anna has filed', anna.do.file(NEXT_WEEK)),
    );

    const withdrawn = done(
      await When('she withdraws it', anna.do.withdraw(first.id)),
    );
    Then('it is withdrawn', () => {
      expect(withdrawn.status).toBe('withdrawn');
    });

    const second = done(
      await When('she files the same days again', anna.do.file(NEXT_WEEK)),
    );
    Then('the days are free to ask for, as a request of its own', () => {
      expect(second.status).toBe('submitted');
      expect(second.id).not.toBe(first.id);
    });
    await Then('both are hers to see, the withdrawn one and the new', async () => {
      const own = done(await anna.get.ownRequests());
      expect(own.map((request) => request.status).toSorted()).toEqual([
        'submitted',
        'withdrawn',
      ]);
    });
  });

  /** What the employer does not get to do. */
  refusal('the employer files a request', async () => {
    const filed = await When(
      'Marta files a week for herself',
      marta.cannot.file(NEXT_WEEK),
    );
    Then('the application has no such thing for her', () => {
      expect(filed).toEqual(refused());
    });
  });
});

/** A process of one step: an interaction the employee chooses to make. */
manualProcess('Check the days left', () => {
  path('check the days left', async () => {
    const left = done(
      await When('Anna checks what she has left', anna.get.allowance()),
    );
    Then('she sees the 26 days of the year', () => {
      expect(left).toEqual({ granted: 26, taken: 0, left: 26 });
    });
  });
});
