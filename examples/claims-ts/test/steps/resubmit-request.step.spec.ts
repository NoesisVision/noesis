import { afterEach, beforeEach, expect } from 'bun:test';
import type { Actor } from '#test/contract/actors.ts';
import type { Commands } from '#test/contract/leave-requests.ts';
import { done, refused } from '#test/dsl/outcome.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { Given, Then, When } from '#test/dsl/steps.ts';
import type { LeaveRequestsDriver } from '#test/drivers/driver.ts';
import { openLeaveRequests } from '#test/drivers/open.ts';
import { A_WEEKEND, NEXT_WEEK, OVER_A_WEEKEND } from '#test/support/days.ts';
import { cast } from '#test/support/world.ts';

let app: LeaveRequestsDriver;
let anna: Actor<'Employee'>;
let marta: Actor<'Employer'>;
beforeEach(() => {
  app = openLeaveRequests();
  ({ anna, marta } = cast(app));
});
afterEach(() => app.close());

/** A leg: how things stand before most of the scenarios begin, told once. */
async function annaHasAWeekSentBack() {
  const filed = done(
    await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)),
  );
  await Given(
    "Marta's sending it back",
    marta.do.decide(filed.id, {
      outcome: 'returned',
      note: 'The audit is that week',
    }),
  );
  return filed;
}

behavior<Commands>('resubmit', () => {
  rule.stateChange('a corrected request waits for the employer again', () => {
    scenario('sends it again with other days', async () => {
      const request = await annaHasAWeekSentBack();

      const again = await When(
        'Anna sends it again for other days',
        anna.do.resubmit(request.id, OVER_A_WEEKEND),
      );

      Then('it is submitted for the new days, counted anew', () => {
        expect(done(again)).toMatchObject({
          id: request.id,
          status: 'submitted',
          from: '2026-03-12',
          to: '2026-03-17',
          days: 4,
        });
      });
    });
  });

  rule.validation('corrected days meet the rules of filing', () => {
    scenario('refuses a weekend', async () => {
      const request = await annaHasAWeekSentBack();

      const again = await When(
        'Anna sends it again for a weekend',
        anna.do.resubmit(request.id, A_WEEKEND),
      );

      Then('it is refused for holding no working day', () => {
        expect(again).toEqual(refused('no_working_day'));
      });
    });
  });

  rule.coordination('only a request sent back is sent again', () => {
    scenario('refuses to send a waiting request again', async () => {
      const request = done(
        await Given('a week Anna has filed', anna.do.file(NEXT_WEEK)),
      );

      const again = await When(
        'she sends it again before any answer',
        anna.do.resubmit(request.id, OVER_A_WEEKEND),
      );

      Then('it is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });
});
