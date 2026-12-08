/*
 * The three steps a block spec is told in. A block is exercised by calling
 * it, with nobody acting in a role, so each step takes what it says and the
 * code that carries it out, and answers what that code answers. A step spec
 * and a process spec are told in steps that are values (`steps.ts`).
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
