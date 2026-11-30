import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/dsl/actors.ts';
import { done, refused } from '#test/dsl/leave-requests.ts';
import { manualProcess, path, refusal } from '#test/dsl/process.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEK_IN_JULY,
  NEXT_WEEK,
  THE_WEEK_AFTER,
} from '#test/support/days.ts';
import { Then, When } from '#test/support/spec-steps.ts';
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
 * and decides each next step themselves. Each path is one way through it;
 * each `When` is one interaction, by the person who makes it, and what they
 * call names the step and the behavior it reaches.
 */

/** An employee takes days off, and the employer has the last word. */
manualProcess('Take leave', () => {
  /** The employer grants the days asked for. */
  path('take a vacation', async () => {
    const filed = await When('Anna files a week in July', () =>
      anna.do.file(A_WEEK_IN_JULY),
    );
    Then('it waits for the employer', () => {
      expect(done(filed).status).toBe('submitted');
    });

    const inbox = await When('Marta looks at every request', () =>
      marta.get.allRequests(),
    );
    Then("Anna's is the one waiting", () => {
      expect(done(inbox)).toMatchObject([
        { id: done(filed).id, employee: 'anna', status: 'submitted' },
      ]);
    });

    const decided = await When('Marta accepts it', () =>
      marta.do.decide(done(filed).id, { outcome: 'accepted' }),
    );
    Then('the days are granted', () => {
      expect(done(decided).status).toBe('accepted');
    });

    const left = await When('Anna checks what she has left', () =>
      anna.get.allowance(),
    );
    Then('the week is taken off her 26 days', () => {
      expect(done(left)).toEqual({ granted: 26, taken: 5, left: 21 });
    });
  });

  /** The employer cannot spare the days asked for; the employee picks others. */
  path('correct a request the employer sent back', async () => {
    const filed = await When('Anna files a week in July', () =>
      anna.do.file(A_WEEK_IN_JULY),
    );
    const id = done(filed).id;

    const returned = await When('Marta sends it back, naming the reason', () =>
      marta.do.decide(id, {
        outcome: 'returned',
        note: 'Two people are away that week',
      }),
    );
    Then('it waits for Anna to correct it', () => {
      expect(done(returned).status).toBe('returned');
    });

    const again = await When('Anna sends it again for the week after', () =>
      anna.do.resubmit(id, THE_WEEK_AFTER),
    );
    Then('it waits for the employer with the new days', () => {
      expect(done(again)).toMatchObject({
        status: 'submitted',
        from: '2026-07-13',
        to: '2026-07-17',
      });
    });

    const decided = await When('Marta accepts it', () =>
      marta.do.decide(id, { outcome: 'accepted' }),
    );
    Then('the request is accepted, its whole story kept', () => {
      expect(done(decided)).toMatchObject({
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
    const first = await When('Anna files next week', () =>
      anna.do.file(NEXT_WEEK),
    );

    const withdrawn = await When('she withdraws it', () =>
      anna.do.withdraw(done(first).id),
    );
    Then('it is withdrawn', () => {
      expect(done(withdrawn).status).toBe('withdrawn');
    });

    const second = await When('she files the same days again', () =>
      anna.do.file(NEXT_WEEK),
    );
    Then('the days are free to ask for, as a request of its own', () => {
      expect(done(second).status).toBe('submitted');
      expect(done(second).id).not.toBe(done(first).id);
    });

    const own = await When('she lists her requests', () =>
      anna.get.ownRequests(),
    );
    Then('both are there, the withdrawn one and the new', () => {
      expect(done(own).map((request) => request.status).toSorted()).toEqual([
        'submitted',
        'withdrawn',
      ]);
    });
  });

  /** What the employer does not get to do. */
  refusal('the employer files a request', async () => {
    const filed = await When('Marta files a week for herself', () =>
      marta.do.file(NEXT_WEEK),
    );
    Then('the application has no such thing for her', () => {
      expect(filed).toEqual(refused());
    });
  });
});

/** A process of one step: an interaction the employee chooses to make. */
manualProcess('Check the days left', () => {
  path('check the days left', async () => {
    const left = await When('Anna checks what she has left', () =>
      anna.get.allowance(),
    );
    Then('she sees the 26 days of the year', () => {
      expect(done(left)).toEqual({ granted: 26, taken: 0, left: 26 });
    });
  });
});
