import { describe, it } from 'bun:test';

/*
 * How a process spec is told. A process is work in which someone meets the
 * application more than once and decides each next step themselves. A path
 * is one way through it, its `When` steps in the order they are taken, and a
 * refusal is something it does not let them do.
 *
 * The scanner knows these by the tags on their declarations here, and the
 * actor and the behavior of a step by the types of what the step calls
 * (`Reaches`, and `Does` and `Gets` in `actors.ts`). A spec carries no tag.
 */

/**
 * Work a person does with the application, one or more ways through it.
 * @noesis suite process
 */
export function manualProcess(name: string, paths: () => void): void {
  describe(name, paths);
}

/**
 * One way through the process, step by step.
 * @noesis test path
 */
export function path(name: string, walk: () => Promise<void>): void {
  it(name, walk);
}

/**
 * Something the application does not let that person do: no way through
 * the process.
 * @noesis test refusal
 */
export function refusal(name: string, walk: () => Promise<void>): void {
  it(name, walk);
}

declare const reaches: unique symbol;

/**
 * A call that reaches the behavior of `Block`. The scanner reads `Block`
 * from the type; nothing of it is left at runtime.
 * @noesis invokes
 */
export type Reaches<Block, Call> = Call & { readonly [reaches]?: Block };
