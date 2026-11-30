export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** A clock that stands still, for specs and for a reproducible demo. */
export function fixedClock(instant: string): Clock {
  return { now: () => new Date(instant) };
}

/** The calendar day of an instant, as `YYYY-MM-DD` in UTC. */
export function dayOf(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}
