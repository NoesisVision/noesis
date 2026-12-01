/*
 * How an interaction with an application ended, and what a spec asks of
 * the answer. It names no application: a contract answers `Outcome`s of its
 * own views (`test/contract`).
 */

/**
 * How an interaction ended. A refusal lists the rules the request broke, by
 * their codes; it lists none when the act itself was not open to that person
 * or did not fit the state of things. Which of those it was is a layer's own
 * matter (a status code, a missing button), and no spec here tells them apart.
 */
export type Outcome<Value> =
  | { ok: true; value: Value }
  | { ok: false; violations: readonly string[] };

/** The value of an interaction that must have gone through. */
export function done<Value>(outcome: Outcome<Value>): Value {
  if (!outcome.ok) {
    throw new Error(
      `Expected it to go through, but it was refused${
        outcome.violations.length === 0
          ? ''
          : `: ${outcome.violations.join(', ')}`
      }`,
    );
  }
  return outcome.value;
}

/** What a spec expects of an interaction that must be refused. */
export function refused(...violations: string[]): Outcome<never> {
  return { ok: false, violations };
}

/** The one thing in a list that must hold exactly one. */
export function only<Item>(items: readonly Item[]): Item {
  const [item, ...others] = items;
  if (item === undefined || others.length > 0) {
    throw new Error(`Expected one, but there are ${items.length}`);
  }
  return item;
}
