import { expect } from 'bun:test';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '#backend/core/requests/domain/request-draft.ts';
import { Given, Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { TODAY } from '#test/support/world.ts';

const context = { today: TODAY, daysLeft: 26, onDemandLeft: 4 };
const draft = (from: string, to: string) => new RequestDraftVO(DateRangeVO.of(from, to));
const onDemand = (from: string, to: string) =>
  new RequestDraftVO(DateRangeVO.of(from, to), 'on_demand');

behavior<RequestDraftVO>('assess', () => {
  rule.validation('a draft names every rule it breaks', () => {
    scenario('names both the past and the missing working day', () => {
      const { violations } = When('the weekend before today is assessed', () =>
        draft('2026-02-28', '2026-03-01').assess(context),
      );

      Then('it is in the past and holds no working day', () => {
        expect(violations).toEqual(['period_in_past', 'no_working_day']);
      });
    });
  });

  rule.validation('the days lie in one calendar year', () => {
    scenario('refuses days across New Year', () => {
      const { violations } = When('28 December to 2 January is assessed', () =>
        draft('2026-12-28', '2027-01-02').assess(context),
      );

      Then('it spans two years', () => {
        expect(violations).toEqual(['period_spans_years']);
      });
    });
  });

  rule.validation('a draft asks for no more than is left', () => {
    scenario('lets through exactly what is left', () => {
      const tight = Given('an employee with five days left', () => ({
        today: TODAY,
        daysLeft: 5,
        onDemandLeft: 4,
      }));

      const assessment = When('a working week is assessed', () =>
        draft('2026-03-09', '2026-03-13').assess(tight),
      );

      Then('it counts five days and breaks nothing', () => {
        expect(assessment).toEqual({ days: 5, violations: [] });
      });
    });

    scenario('refuses one day more', () => {
      const tight = Given('an employee with four days left', () => ({
        today: TODAY,
        daysLeft: 4,
        onDemandLeft: 4,
      }));

      const { violations } = When('a working week is assessed', () =>
        draft('2026-03-09', '2026-03-13').assess(tight),
      );

      Then('it exceeds the allowance', () => {
        expect(violations).toEqual(['allowance_exceeded']);
      });
    });
  });

  rule.validation('leave on demand begins the day it is taken', () => {
    scenario('lets through leave on demand from today', () => {
      const assessment = When('today and tomorrow are assessed, on demand', () =>
        onDemand('2026-03-02', '2026-03-03').assess(context),
      );

      Then('it counts two days and breaks nothing', () => {
        expect(assessment).toEqual({ days: 2, violations: [] });
      });
    });

    scenario('refuses leave on demand from tomorrow', () => {
      const { violations } = When('tomorrow is assessed, on demand', () =>
        onDemand('2026-03-03', '2026-03-03').assess(context),
      );

      Then('it does not begin today', () => {
        expect(violations).toEqual(['on_demand_not_today']);
      });
    });
  });

  rule.validation('leave on demand asks for no more days on demand than are left', () => {
    scenario('refuses two days when one is left', () => {
      const tight = Given('an employee with one day on demand left', () => ({
        today: TODAY,
        daysLeft: 20,
        onDemandLeft: 1,
      }));

      const { violations } = When('today and tomorrow are assessed, on demand', () =>
        onDemand('2026-03-02', '2026-03-03').assess(tight),
      );

      Then('it exceeds the days on demand', () => {
        expect(violations).toEqual(['on_demand_exceeded']);
      });
    });

    scenario('asks nothing of them for planned leave', () => {
      const spent = Given('an employee with no day on demand left', () => ({
        today: TODAY,
        daysLeft: 20,
        onDemandLeft: 0,
      }));

      const { violations } = When('a planned working week is assessed', () =>
        draft('2026-03-09', '2026-03-13').assess(spent),
      );

      Then('it breaks nothing', () => {
        expect(violations).toEqual([]);
      });
    });
  });
});
