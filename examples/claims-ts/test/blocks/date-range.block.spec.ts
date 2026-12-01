import { describe, expect, it } from 'bun:test';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { InvalidRequestError } from '#backend/core/shared/domain/errors.ts';
import { Then, When } from '#test/support/spec-steps.ts';

describe('DateRangeVO.of', () => {
  describe('validation: a range ends no earlier than it starts', () => {
    it('refuses a range ending before it starts', () => {
      const reversed = When('13 to 9 March 2026 is made a range', () => () =>
        DateRangeVO.of('2026-03-13', '2026-03-09'),
      );

      Then('it is invalid, as reversed', () => {
        expect(reversed).toThrow(new InvalidRequestError(['period_reversed']));
      });
    });
  });
});

describe('DateRangeVO.workingDays', () => {
  describe('computation: Monday to Friday are working days', () => {
    it('counts a whole week as five', () => {
      const days = When('Monday 9 to Sunday 15 March 2026 is counted', () =>
        DateRangeVO.of('2026-03-09', '2026-03-15').workingDays(),
      );

      Then('it is five days', () => {
        expect(days).toBe(5);
      });
    });

    it('counts a single Wednesday as one', () => {
      const days = When('Wednesday 11 March 2026 alone is counted', () =>
        DateRangeVO.of('2026-03-11', '2026-03-11').workingDays(),
      );

      Then('it is one day', () => {
        expect(days).toBe(1);
      });
    });

    it('counts a weekend as none', () => {
      const days = When('Saturday 14 and Sunday 15 March 2026 are counted', () =>
        DateRangeVO.of('2026-03-14', '2026-03-15').workingDays(),
      );

      Then('it is no day', () => {
        expect(days).toBe(0);
      });
    });
  });
});

describe('DateRangeVO.overlaps', () => {
  describe('computation: ranges that share a day overlap', () => {
    it('finds a period that ends on the day another starts', () => {
      const shared = When('one ends on the 13th and the other starts on it', () =>
        DateRangeVO.of('2026-03-09', '2026-03-13').overlaps(
          DateRangeVO.of('2026-03-13', '2026-03-17'),
        ),
      );

      Then('they overlap', () => {
        expect(shared).toBe(true);
      });
    });

    it('lets two ranges follow each other', () => {
      const shared = When('one ends on the 13th and the other starts on the 14th', () =>
        DateRangeVO.of('2026-03-09', '2026-03-13').overlaps(
          DateRangeVO.of('2026-03-14', '2026-03-17'),
        ),
      );

      Then('they do not overlap', () => {
        expect(shared).toBe(false);
      });
    });
  });
});

describe('DateRangeVO.startsAfter', () => {
  describe('computation: a range starts after every day before its first', () => {
    it('starts after the day before its first', () => {
      const after = When('a range from the 9th is asked about the 8th', () =>
        DateRangeVO.of('2026-03-09', '2026-03-13').startsAfter('2026-03-08'),
      );

      Then('it starts after it', () => {
        expect(after).toBe(true);
      });
    });

    it('does not start after its own first day', () => {
      const after = When('a range from the 9th is asked about the 9th', () =>
        DateRangeVO.of('2026-03-09', '2026-03-13').startsAfter('2026-03-09'),
      );

      Then('it does not start after it', () => {
        expect(after).toBe(false);
      });
    });
  });
});
