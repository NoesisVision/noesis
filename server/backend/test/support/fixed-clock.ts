import type { Clock } from '#backend/app/clock';

export function fixedClock(instant: string): Clock {
  return { now: () => instant, today: () => instant.slice(0, 10) };
}
