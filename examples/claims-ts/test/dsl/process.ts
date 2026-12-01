import { describe, it } from 'bun:test';

/*
 * How a process spec is told. A process is work in which someone meets the
 * application more than once and decides each next step themselves. A path
 * is one way through it, its `Given` and `When` steps in the order they are
 * taken, and a refusal is something it does not let them do.
 *
 * A step is a value: `anna.do.file(period)` makes a `Step` and takes
 * nothing yet, and `Given` and `When` accept nothing else, so each holds one
 * interaction by one person. `Then` holds what that person then reads; a
 * question asked inside it is a check, and no step of the process.
 *
 * The scanner knows a process, a path and a refusal by the tags on their
 * declarations here, and the actor and the behavior of a step by the types
 * of the call a step is handed (`Reaches`, and `Does`, `Gets` and `Cannot`
 * in `actors.ts`). A spec carries no tag.
 */

/** What the path being walked has told so far, for the day it fails. */
let story: string[] = [];

/** `walk`, which says how far it got when it fails. */
function told(walk: () => Promise<void>): () => Promise<void> {
  return async () => {
    story = [];
    try {
      await walk();
    } catch (error) {
      if (error instanceof Error && story.length > 0) {
        error.message += `\n\nThe way here:\n${story
          .map((line) => `  ${line}`)
          .join('\n')}`;
      }
      throw error;
    }
  };
}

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

declare const reaches: unique symbol;

/**
 * A call that reaches the behavior of `Block`. The scanner reads `Block`
 * from the type; nothing of it is left at runtime.
 * @noesis invokes
 */
export type Reaches<Block, Call> = Call & { readonly [reaches]?: Block };

/**
 * One interaction by one person, not yet made: it is taken when it is
 * awaited, once, and answers what the application answered. Only an actor
 * makes one (`actors.ts`), which is what lets `Given` and `When` refuse
 * anything else.
 */
export class Step<Answer> implements PromiseLike<Answer> {
  /** The role of who takes it. */
  readonly actor: string;
  /** The member of the contract it calls. */
  readonly member: string;
  readonly #take: () => Promise<Answer>;
  #taken: Promise<Answer> | undefined;

  constructor(actor: string, member: string, take: () => Promise<Answer>) {
    this.actor = actor;
    this.member = member;
    this.#take = take;
  }

  then<Kept = Answer, Failed = never>(
    kept?: ((answer: Answer) => Kept | PromiseLike<Kept>) | null,
    failed?: ((reason: unknown) => Failed | PromiseLike<Failed>) | null,
  ): Promise<Kept | Failed> {
    this.#taken ??= this.#take();
    return this.#taken.then(kept, failed);
  }
}

async function take<Answer>(
  keyword: string,
  text: string,
  step: Step<Answer>,
): Promise<Answer> {
  story.push(`${keyword} ${text} (${step.actor}: ${step.member})`);
  return await step;
}

/**
 * A step taken before the path's own begin: what has already happened, by
 * someone's doing. It is a step of the process as any other.
 */
export function Given<Answer>(
  state: string,
  step: Step<Answer>,
): Promise<Answer> {
  return take('Given', state, step);
}

/** A step of the path: one interaction, by the person who makes it. */
export function When<Answer>(
  action: string,
  step: Step<Answer>,
): Promise<Answer> {
  return take('When', action, step);
}

/**
 * What the person reads after a step, before choosing the next. A question
 * asked in here checks the answer and is no step.
 */
export function Then<Result>(outcome: string, check: () => Result): Result {
  story.push(`Then ${outcome}`);
  return check();
}
