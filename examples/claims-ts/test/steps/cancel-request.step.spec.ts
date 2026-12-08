import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Commands } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { NEXT_WEEK, TODAY_AND_TOMORROW } from '#test/support/days.ts';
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

/** A leg: how things stand before most of the scenarios begin, told once. */
async function annaHasAGrantedWeek() {
  const filed = done(
    await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)),
  );
  return done(
    await Given(
      "Marta's acceptance of it",
      marta.do.decide(filed.id, { outcome: 'accepted' }),
    ),
  );
}

behavior<Commands>('cancel', () => {
  rule.stateChange('an employee gives back leave already granted', () => {
    scenario('cancels an accepted request', async () => {
      const request = await annaHasAGrantedWeek();

      const cancelled = await When(
        'Anna cancels it',
        anna.do.cancel(request.id),
      );

      Then('it is cancelled', () => {
        expect(done(cancelled).status).toBe('cancelled');
      });
    });
  });

  rule.validation('leave is cancelled before its first day', () => {
    scenario('refuses leave that begins today', async () => {
      const filed = done(
        await Given(
          'today and tomorrow, which Anna has filed',
          anna.do.file(TODAY_AND_TOMORROW),
        ),
      );
      const request = done(
        await Given(
          "Marta's acceptance of them",
          marta.do.decide(filed.id, { outcome: 'accepted' }),
        ),
      );

      const cancelled = await When(
        'Anna cancels it',
        anna.do.cancel(request.id),
      );

      Then('it is refused as already begun', () => {
        expect(cancelled).toEqual(refused('leave_started'));
      });
    });
  });

  rule.validation('only its employee cancels leave', () => {
    scenario('refuses another employee', async () => {
      const request = await annaHasAGrantedWeek();

      const cancelled = await When(
        'Piotr cancels it',
        piotr.do.cancel(request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });

    scenario('refuses the employer', async () => {
      const request = await annaHasAGrantedWeek();

      const cancelled = await When(
        'Marta cancels it',
        marta.cannot.cancel(request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });
  });

  rule.coordination('only granted leave is cancelled', () => {
    scenario('refuses to cancel a request still waiting', async () => {
      const request = done(
        await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)),
      );

      const cancelled = await When(
        'she cancels it before any answer',
        anna.do.cancel(request.id),
      );

      Then('it is refused', () => {
        expect(cancelled).toEqual(refused());
      });
    });
  });

  rule.post('cancelled leave gives its days back', () => {
    scenario('leaves the whole allowance again', async () => {
      const request = await annaHasAGrantedWeek();

      await When('Anna cancels it', anna.do.cancel(request.id));

      await Then('she has all 26 days left', async () => {
        expect(done(await anna.get.allowance()).left).toBe(26);
      });
    });

    scenario('frees the days to be asked for again', async () => {
      const request = await annaHasAGrantedWeek();

      await When('Anna cancels it', anna.do.cancel(request.id));

      await Then('she can file the same week anew', async () => {
        expect(done(await anna.do.file(NEXT_WEEK)).status).toBe('submitted');
      });
    });
  });

  rule.post('a cancellation is kept with who made it', () => {
    scenario('keeps the cancellation after the acceptance', async () => {
      const request = await annaHasAGrantedWeek();

      const cancelled = await When(
        'Anna cancels it',
        anna.do.cancel(request.id),
      );

      Then('its history ends with the cancellation by Anna', () => {
        expect(done(cancelled).history).toEqual([
          { type: 'filed', by: 'anna' },
          { type: 'accepted', by: 'marta' },
          { type: 'cancelled', by: 'anna' },
        ]);
      });
    });
  });
});
