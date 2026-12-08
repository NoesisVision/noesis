import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import { done, only, refused } from '#test/dsl/outcome.ts';
import { manualProcess, path, refusal } from '#test/dsl/process.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import {
  A_WEEK_IN_JULY,
  THE_WEEK_AFTER,
  TODAY_AND_TOMORROW,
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

/** A leg: what has happened before most of the paths begin, told once. */
async function annaHasAGrantedWeekInJuly() {
  const filed = done(
    await Given(
      'a week in July, which Anna has filed',
      anna.do.file(A_WEEK_IN_JULY),
    ),
  );
  return done(
    await Given(
      "Marta's acceptance of it",
      marta.do.decide(filed.id, { outcome: 'accepted' }),
    ),
  );
}

/** An employee gives back days the employer granted, before they begin. */
manualProcess('Cancel granted leave', () => {
  /** The days are no longer needed. */
  path('give the days back', async () => {
    const granted = await annaHasAGrantedWeekInJuly();

    const cancelled = done(
      await When('Anna cancels it', anna.do.cancel(granted.id)),
    );
    Then('it is cancelled', () => {
      expect(cancelled.status).toBe('cancelled');
    });

    const left = done(
      await When('Anna checks what she has left', anna.get.allowance()),
    );
    Then('she has all her 26 days again', () => {
      expect(left).toEqual({ granted: 26, taken: 0, left: 26 });
    });

    const all = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then('she sees the week given back, and by whom', () => {
      expect(only(all)).toMatchObject({
        id: granted.id,
        status: 'cancelled',
        history: [
          { type: 'filed', by: 'anna' },
          { type: 'accepted', by: 'marta' },
          { type: 'cancelled', by: 'anna' },
        ],
      });
    });
  });

  /** The plans moved: one week is given back and another asked for. */
  path('take other days instead', async () => {
    const granted = await annaHasAGrantedWeekInJuly();

    done(await When('Anna cancels it', anna.do.cancel(granted.id)));

    const other = done(
      await When('she files the week after', anna.do.file(THE_WEEK_AFTER)),
    );
    Then('it waits for the employer, as a request of its own', () => {
      expect(other.status).toBe('submitted');
      expect(other.id).not.toBe(granted.id);
    });

    const decided = done(
      await When(
        'Marta accepts it',
        marta.do.decide(other.id, { outcome: 'accepted' }),
      ),
    );
    Then('the new days are granted', () => {
      expect(decided.status).toBe('accepted');
    });
    await Then('one week is taken off her 26 days, not two', async () => {
      expect(done(await anna.get.allowance())).toEqual({
        granted: 26,
        taken: 5,
        left: 21,
      });
    });
  });

  /** The leave has begun: what is taken stays taken. */
  path('find it too late to cancel', async () => {
    const filed = done(
      await Given(
        'today and tomorrow, which Anna has filed',
        anna.do.file(TODAY_AND_TOMORROW),
      ),
    );
    done(
      await Given(
        "Marta's acceptance of it",
        marta.do.decide(filed.id, { outcome: 'accepted' }),
      ),
    );

    const cancelled = await When('Anna cancels it', anna.do.cancel(filed.id));
    Then('it is refused, as the leave has begun', () => {
      expect(cancelled).toEqual(refused('leave_started'));
    });
    await Then('the days stay granted', async () => {
      expect(only(done(await anna.get.ownRequests())).status).toBe('accepted');
    });
  });

  /** What the employer does not get to do. */
  refusal('the employer cancels granted leave', async () => {
    const granted = await annaHasAGrantedWeekInJuly();

    const cancelled = await When(
      'Marta cancels it',
      marta.cannot.cancel(granted.id),
    );
    Then('the application has no such thing for her', () => {
      expect(cancelled).toEqual(refused());
    });
  });
});
