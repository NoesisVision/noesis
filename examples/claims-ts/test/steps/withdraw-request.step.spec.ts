import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Commands } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { NEXT_WEEK } from '#test/support/days.ts';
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

/** A leg: where every scenario begins, told once. */
async function annaHasFiledAWeek() {
  return done(await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)));
}

behavior<Commands>('withdraw', () => {
  rule.stateChange('an employee takes back a request not yet settled', () => {
    scenario('withdraws a waiting request', async () => {
      const request = await annaHasFiledAWeek();

      const withdrawn = await When(
        'she withdraws it',
        anna.do.withdraw(request.id),
      );

      Then('it is withdrawn', () => {
        expect(done(withdrawn).status).toBe('withdrawn');
      });
    });
  });

  rule.validation('only its employee withdraws a request', () => {
    scenario('refuses another employee', async () => {
      const request = await annaHasFiledAWeek();

      const withdrawn = await When(
        'Piotr withdraws it',
        piotr.do.withdraw(request.id),
      );

      Then('it is refused', () => {
        expect(withdrawn).toEqual(refused());
      });
    });
  });

  rule.coordination('a settled request stays settled', () => {
    scenario('refuses to withdraw an accepted request', async () => {
      const request = await annaHasFiledAWeek();
      await Given(
        "Marta's acceptance of it",
        marta.do.decide(request.id, { outcome: 'accepted' }),
      );

      const withdrawn = await When(
        'Anna withdraws it',
        anna.do.withdraw(request.id),
      );

      Then('it is refused', () => {
        expect(withdrawn).toEqual(refused());
      });
    });
  });

  rule.post('a withdrawn request gives its days back', () => {
    scenario('leaves the whole allowance again', async () => {
      const request = await annaHasFiledAWeek();

      await When('she withdraws it', anna.do.withdraw(request.id));

      await Then('she has all 26 days left', async () => {
        expect(done(await anna.get.allowance()).left).toBe(26);
      });
    });
  });
});
