import { describe, expect, it } from 'bun:test';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '#backend/core/requests/domain/request-draft.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { TODAY } from '#test/support/world.ts';

const context = { today: TODAY, daysLeft: 26 };
const draft = (from: string, to: string) => new RequestDraftVO(DateRangeVO.of(from, to));

describe('RequestDraftVO.assess', () => {
  describe('validation: a draft names every rule it breaks', () => {
    it('names both the past and the missing working day', () => {
      const { violations } = When('the weekend before today is assessed', () =>
        draft('2026-02-28', '2026-03-01').assess(context),
      );

      Then('it is in the past and holds no working day', () => {
        expect(violations).toEqual(['period_in_past', 'no_working_day']);
      });
    });
  });

  describe('validation: the days lie in one calendar year', () => {
    it('refuses days across New Year', () => {
      const { violations } = When('28 December to 2 January is assessed', () =>
        draft('2026-12-28', '2027-01-02').assess(context),
      );

      Then('it spans two years', () => {
        expect(violations).toEqual(['period_spans_years']);
      });
    });
  });

  describe('validation: a draft asks for no more than is left', () => {
    it('lets through exactly what is left', () => {
      const tight = Given('an employee with five days left', () => ({
        today: TODAY,
        daysLeft: 5,
      }));

      const assessment = When('a working week is assessed', () =>
        draft('2026-03-09', '2026-03-13').assess(tight),
      );

      Then('it counts five days and breaks nothing', () => {
        expect(assessment).toEqual({ days: 5, violations: [] });
      });
    });

    it('refuses one day more', () => {
      const tight = Given('an employee with four days left', () => ({
        today: TODAY,
        daysLeft: 4,
      }));

      const { violations } = When('a working week is assessed', () =>
        draft('2026-03-09', '2026-03-13').assess(tight),
      );

      Then('it exceeds the allowance', () => {
        expect(violations).toEqual(['allowance_exceeded']);
      });
    });
  });
});
