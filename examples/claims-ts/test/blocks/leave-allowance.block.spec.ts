import { expect } from 'bun:test';
import { PersonIdVO } from '#backend/core/access/domain/person.ts';
import { DecisionVO } from '#backend/core/requests/domain/decision.ts';
import { LeaveAllowanceVO } from '#backend/core/requests/domain/leave-allowance.ts';
import { LeavePolicy } from '#backend/core/requests/domain/leave-policy.ts';
import { LeaveRequestAggregate } from '#backend/core/requests/domain/leave-request.ts';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '#backend/core/requests/domain/request-draft.ts';
import { RequestIdVO } from '#backend/core/requests/domain/request-id.ts';
import { Given, Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { NOW } from '#test/support/world.ts';

const anna = PersonIdVO.of('anna');
const marta = PersonIdVO.of('marta');
const at = new Date(NOW);

/** Monday to Friday of a week in June: five working days. */
const WEEK_IN_JUNE = {
  2026: DateRangeVO.of('2026-06-01', '2026-06-05'),
  2027: DateRangeVO.of('2027-06-07', '2027-06-11'),
};

const weekIn = (year: keyof typeof WEEK_IN_JUNE) =>
  LeaveRequestAggregate.file(
    RequestIdVO.mint(),
    anna,
    new RequestDraftVO(WEEK_IN_JUNE[year]),
    [],
    new LeavePolicy(),
    at,
  );

/** Today and tomorrow, taken on demand: two working days. */
const twoDaysOnDemand = () =>
  LeaveRequestAggregate.takeOnDemand(
    RequestIdVO.mint(),
    anna,
    new RequestDraftVO(DateRangeVO.of('2026-03-02', '2026-03-03'), 'on_demand'),
    [],
    new LeavePolicy(),
    at,
  );

const decidedWeekIn = (
  year: keyof typeof WEEK_IN_JUNE,
  outcome: DecisionVO['outcome'],
) => {
  const request = weekIn(year);
  request.decide(DecisionVO.of(outcome), marta, at);
  return request;
};

behavior<typeof LeaveAllowanceVO>('of', () => {
  rule.configuration('a year grants 26 days', () => {
    scenario('grants 26 days with no request', () => {
      const allowance = When('the allowance of 2026 is worked out with no request', () =>
        LeaveAllowanceVO.of(2026, []),
      );

      Then('26 are granted and left', () => {
        expect(allowance.snapshot()).toEqual({
          year: 2026,
          granted: 26,
          taken: 0,
          left: 26,
          onDemandLeft: 4,
        });
      });
    });
  });

  rule.computation('only requests that hold their days take them', () => {
    scenario('counts a waiting and an accepted request, not a rejected one', () => {
      const requests = Given('a waiting, an accepted and a rejected week of 2026', () => [
        weekIn(2026),
        decidedWeekIn(2026, 'accepted'),
        decidedWeekIn(2026, 'rejected'),
      ]);

      const allowance = When('the allowance of 2026 is worked out', () =>
        LeaveAllowanceVO.of(2026, requests),
      );

      Then('ten days are taken', () => {
        expect(allowance.snapshot()).toMatchObject({ taken: 10, left: 16 });
      });
    });
  });

  rule.computation('a year counts its own days alone', () => {
    scenario('leaves out a request of another year', () => {
      const requests = Given('a week of 2026 and a week of 2027', () => [
        weekIn(2026),
        weekIn(2027),
      ]);

      const allowance = When('the allowance of 2027 is worked out', () =>
        LeaveAllowanceVO.of(2027, requests),
      );

      Then('five days are taken', () => {
        expect(allowance.taken).toBe(5);
      });
    });
  });

  rule.computation('days on demand come off the year and off a limit of their own', () => {
    scenario('counts a planned week against the year alone, and days on demand against both', () => {
      const requests = Given('a planned week and two days taken on demand in 2026', () => [
        weekIn(2026),
        twoDaysOnDemand(),
      ]);

      const allowance = When('the allowance of 2026 is worked out', () =>
        LeaveAllowanceVO.of(2026, requests),
      );

      Then('seven days are taken, and two of the four on demand are left', () => {
        expect(allowance.snapshot()).toMatchObject({
          taken: 7,
          left: 19,
          onDemandLeft: 2,
        });
      });
    });
  });
});
