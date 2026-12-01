import type { DateRangeInput } from '#backend/core/shared/application/date-range-input.ts';

/*
 * Days the specs ask for, seen from Monday 2 March 2026 (world.ts).
 */

/** Today alone, a Monday: 1 working day. */
export const TODAY_ALONE: DateRangeInput = { from: '2026-03-02', to: '2026-03-02' };

/** Today and tomorrow: 2 working days. */
export const TODAY_AND_TOMORROW: DateRangeInput = { from: '2026-03-02', to: '2026-03-03' };

/** Today to Thursday: 4 working days, all a year gives on demand. */
export const TODAY_TO_THURSDAY: DateRangeInput = { from: '2026-03-02', to: '2026-03-05' };

/** Today to Friday: 5 working days, one more than a year gives on demand. */
export const THIS_WEEK: DateRangeInput = { from: '2026-03-02', to: '2026-03-06' };

/** Tomorrow alone: 1 working day. */
export const TOMORROW: DateRangeInput = { from: '2026-03-03', to: '2026-03-03' };

/** The Friday of this week: 1 working day. */
export const THIS_FRIDAY: DateRangeInput = { from: '2026-03-06', to: '2026-03-06' };

/** Monday to Friday of next week: 5 working days. */
export const NEXT_WEEK: DateRangeInput = { from: '2026-03-09', to: '2026-03-13' };

/** Thursday to the Tuesday after: 4 working days around a weekend. */
export const OVER_A_WEEKEND: DateRangeInput = { from: '2026-03-12', to: '2026-03-17' };

/** Saturday and Sunday: no working day. */
export const A_WEEKEND: DateRangeInput = { from: '2026-03-14', to: '2026-03-15' };

/** Monday to Friday of last week. */
export const LAST_WEEK: DateRangeInput = { from: '2026-02-23', to: '2026-02-27' };

/** April and May: 43 working days, more than a year grants. */
export const TWO_MONTHS: DateRangeInput = { from: '2026-04-01', to: '2026-05-29' };

/** A week in July: 5 working days. */
export const A_WEEK_IN_JULY: DateRangeInput = { from: '2026-07-06', to: '2026-07-10' };

/** The week after it: 5 working days. */
export const THE_WEEK_AFTER: DateRangeInput = { from: '2026-07-13', to: '2026-07-17' };
