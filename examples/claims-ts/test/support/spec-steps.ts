/*
 * The three steps a spec is told in. Each takes what the step says and the
 * code that carries it out, and answers what that code answers.
 */

export function Given<Result>(_state: string, arrange: () => Result): Result {
  return arrange();
}

export function When<Result>(_action: string, act: () => Result): Result {
  return act();
}

export function Then<Result>(_outcome: string, assert: () => Result): Result {
  return assert();
}
