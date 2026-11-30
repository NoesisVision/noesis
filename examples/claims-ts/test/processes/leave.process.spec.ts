import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { done, refused } from '#test/dsl/leave-requests.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEK_IN_JULY,
  NEXT_WEEK,
  THE_WEEK_AFTER,
} from '#test/support/days.ts';
import { Then, When } from '#test/support/spec-steps.ts';
import { anna, marta } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
beforeEach(() => {
  app = openLeaveRequests();
});
afterEach(() => app.close());

/*
 * A process is work in which someone meets the application more than once
 * and decides each next step themselves. Its test names who does it; each
 * `When` is one interaction, and the contract says which behavior it reaches.
 */
describe('leave request processes', () => {
  /**
   * An employee asks for days off, and the employer grants them.
   * @noesis actor Employee
   * @noesis actor Employer
   */
  it('take a vacation', async () => {
    const filed = await When('Anna files a week in July', () =>
      app.file(anna, A_WEEK_IN_JULY),
    );
    Then('it waits for the employer', () => {
      expect(done(filed).status).toBe('submitted');
    });

    const inbox = await When('Marta looks at every request', () =>
      app.allRequests(marta),
    );
    Then("Anna's is the one waiting", () => {
      expect(done(inbox)).toMatchObject([
        { id: done(filed).id, employee: 'anna', status: 'submitted' },
      ]);
    });

    const decided = await When('Marta accepts it', () =>
      app.decide(marta, done(filed).id, { outcome: 'accepted' }),
    );
    Then('the days are granted', () => {
      expect(done(decided).status).toBe('accepted');
    });

    const left = await When('Anna checks what she has left', () =>
      app.allowance(anna),
    );
    Then('the week is taken off her 26 days', () => {
      expect(done(left)).toEqual({ granted: 26, taken: 5, left: 21 });
    });
  });

  /**
   * The employer cannot spare the days asked for; the employee picks others.
   * @noesis actor Employee
   * @noesis actor Employer
   */
  it('correct a request the employer sent back', async () => {
    const filed = await When('Anna files a week in July', () =>
      app.file(anna, A_WEEK_IN_JULY),
    );
    const id = done(filed).id;

    const returned = await When('Marta sends it back, naming the reason', () =>
      app.decide(marta, id, {
        outcome: 'returned',
        note: 'Two people are away that week',
      }),
    );
    Then('it waits for Anna to correct it', () => {
      expect(done(returned).status).toBe('returned');
    });

    const again = await When('Anna sends it again for the week after', () =>
      app.resubmit(anna, id, THE_WEEK_AFTER),
    );
    Then('it waits for the employer with the new days', () => {
      expect(done(again)).toMatchObject({
        status: 'submitted',
        from: '2026-07-13',
        to: '2026-07-17',
      });
    });

    const decided = await When('Marta accepts it', () =>
      app.decide(marta, id, { outcome: 'accepted' }),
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

  /**
   * Plans change before the employer has answered.
   * @noesis actor Employee
   */
  it('change plans before the employer answers', async () => {
    const first = await When('Anna files next week', () =>
      app.file(anna, NEXT_WEEK),
    );

    const withdrawn = await When('she withdraws it', () =>
      app.withdraw(anna, done(first).id),
    );
    Then('it is withdrawn', () => {
      expect(done(withdrawn).status).toBe('withdrawn');
    });

    const second = await When('she files the same days again', () =>
      app.file(anna, NEXT_WEEK),
    );
    Then('the days are free to ask for, as a request of its own', () => {
      expect(done(second).status).toBe('submitted');
      expect(done(second).id).not.toBe(done(first).id);
    });

    const own = await When('she lists her requests', () =>
      app.ownRequests(anna),
    );
    Then('both are there, the withdrawn one and the new', () => {
      expect(done(own).map((request) => request.status).toSorted()).toEqual([
        'submitted',
        'withdrawn',
      ]);
    });
  });

  /**
   * A process of one step: an interaction the employee chooses to make.
   * @noesis actor Employee
   */
  it('check the days left', async () => {
    const left = await When('Anna checks what she has left', () =>
      app.allowance(anna),
    );
    Then('she sees the 26 days of the year', () => {
      expect(done(left)).toEqual({ granted: 26, taken: 0, left: 26 });
    });
  });

  /**
   * What the employer does not get to do.
   * @noesis actor Employer
   */
  it('look for a request to file as the employer', async () => {
    const filed = await When('Marta files a week for herself', () =>
      app.file(marta, NEXT_WEEK),
    );
    Then('the application has no such thing for her', () => {
      expect(filed).toEqual(refused());
    });
  });
});
