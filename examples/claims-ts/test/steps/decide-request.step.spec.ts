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

behavior<Commands>('decide', () => {
  rule.stateChange('the employer settles a waiting request', () => {
    scenario('accepts it', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Marta accepts it',
        marta.do.decide(request.id, { outcome: 'accepted' }),
      );

      Then('it is accepted', () => {
        expect(done(decided).status).toBe('accepted');
      });
    });

    scenario('rejects it', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Marta rejects it',
        marta.do.decide(request.id, { outcome: 'rejected' }),
      );

      Then('it is rejected', () => {
        expect(done(decided).status).toBe('rejected');
      });
    });
  });

  rule.stateChange('a request sent back waits for its employee', () => {
    scenario('sends it back with what to correct', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Marta sends it back, naming the reason',
        marta.do.decide(request.id, {
          outcome: 'returned',
          note: 'The audit is that week',
        }),
      );

      Then('it is returned', () => {
        expect(done(decided).status).toBe('returned');
      });
    });
  });

  rule.validation('sending a request back says what to correct', () => {
    scenario('refuses to send back without a note', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Marta sends it back with no note',
        marta.do.decide(request.id, { outcome: 'returned' }),
      );

      Then('it is refused for the missing note', () => {
        expect(decided).toEqual(refused('note_required'));
      });
    });
  });

  rule.validation('only the employer decides a request', () => {
    scenario('refuses another employee', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Piotr, an employee, accepts it',
        piotr.cannot.decide(request.id, { outcome: 'accepted' }),
      );

      Then('it is refused', () => {
        expect(decided).toEqual(refused());
      });
    });
  });

  rule.coordination('a request is settled once', () => {
    scenario('refuses to decide a request already accepted', async () => {
      const request = await annaHasFiledAWeek();
      await Given(
        "Marta's acceptance of it",
        marta.do.decide(request.id, { outcome: 'accepted' }),
      );

      const again = await When(
        'she rejects it afterwards',
        marta.do.decide(request.id, { outcome: 'rejected' }),
      );

      Then('the second decision is refused', () => {
        expect(again).toEqual(refused());
      });
    });
  });

  rule.post('a decision is kept with who made it', () => {
    scenario('keeps the acceptance after the filing', async () => {
      const request = await annaHasFiledAWeek();

      const decided = await When(
        'Marta accepts it',
        marta.do.decide(request.id, { outcome: 'accepted' }),
      );

      Then('its history is the filing by Anna, then the acceptance by Marta', () => {
        expect(done(decided).history).toEqual([
          { type: 'filed', by: 'anna' },
          { type: 'accepted', by: 'marta' },
        ]);
      });
    });
  });
});
