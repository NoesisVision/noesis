import { describe, it } from 'bun:test';
import { told } from './steps.ts';

/*
 * How a process spec is told. A process is work in which someone meets the
 * application more than once and decides each next step themselves. A path
 * is one way through it, its `Given` and `When` steps (`steps.ts`) in the
 * order they are taken, and a refusal is something it does not let them do.
 *
 * The scanner knows a process, a path and a refusal by the tags on their
 * declarations here. A spec carries no tag.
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
  it(name, told(walk));
}

/**
 * Something the application does not let that person do: no way through
 * the process.
 * @noesis test refusal
 */
export function refusal(name: string, walk: () => Promise<void>): void {
  it(name, told(walk));
}
