import { InvalidRequestError } from '#backend/core/shared/domain/errors.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const at = (day: string): number => Date.parse(`${day}T00:00:00Z`);

/** A date range as it travels and is stored: plain data. */
export interface DateRangeSnapshot {
  from: string;
  to: string;
}

/**
 * Whole days, from the first to the last, both counted.
 * @noesis valueObject
 */
export class DateRangeVO {
  /** The first day, `YYYY-MM-DD`. */
  readonly from: string;
  /** The last day, `YYYY-MM-DD`. */
  readonly to: string;

  private constructor(from: string, to: string) {
    this.from = from;
    this.to = to;
  }

  /**
   * A range ends no earlier than it starts. The code of that rule keeps the
   * name the API has always sent: `period_reversed`.
   */
  static of(from: string, to: string): DateRangeVO {
    for (const day of [from, to]) {
      if (!ISO_DAY.test(day) || Number.isNaN(at(day))) {
        throw new RangeError(`Not a day: ${day}`);
      }
    }
    if (from > to) throw new InvalidRequestError(['period_reversed']);
    return new DateRangeVO(from, to);
  }

  /** The calendar year the range starts in. */
  get year(): number {
    return Number(this.from.slice(0, 4));
  }

  /** Monday to Friday count; the company keeps no calendar of holidays. */
  workingDays(): number {
    let days = 0;
    for (let day = at(this.from); day <= at(this.to); day += DAY_MS) {
      const weekday = new Date(day).getUTCDay();
      if (weekday !== 0 && weekday !== 6) days++;
    }
    return days;
  }

  /** Ranges that share a day overlap. */
  overlaps(other: DateRangeVO): boolean {
    return this.from <= other.to && other.from <= this.to;
  }

  spansYears(): boolean {
    return this.from.slice(0, 4) !== this.to.slice(0, 4);
  }

  /** @param day `YYYY-MM-DD` */
  startsBefore(day: string): boolean {
    return this.from < day;
  }

  /** @param day `YYYY-MM-DD` */
  startsAfter(day: string): boolean {
    return this.from > day;
  }

  snapshot(): DateRangeSnapshot {
    return { from: this.from, to: this.to };
  }
}
