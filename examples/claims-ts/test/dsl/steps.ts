/*
 * The steps a step spec and a process spec are told in. A step is a value:
 * `anna.do.file(period)` makes a `Step` and takes nothing yet, and `Given`
 * and `When` accept nothing else, so each holds one interaction by one
 * person. `Then` holds what that person then reads; a question asked inside
 * it is a check, and no step.
 *
 * The scanner reads the actor and the behavior of a step from the types of
 * the call it is handed: `Reaches` here, and `Does`, `Gets` and `Cannot` in
 * `actors.ts`. A spec carries no tag.
 */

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

/** One thing a test has told: a step someone took, or what they then read. */
export interface Told {
  readonly keyword: 'Given' | 'When' | 'Then';
  readonly text: string;
  /** The step taken; a `Then` takes none. */
  readonly step?: Step<unknown>;
}

/** What the test being run has told so far, for the day it fails. */
let story: Told[] = [];

function line({ keyword, text, step }: Told): string {
  return step === undefined
    ? `${keyword} ${text}`
    : `${keyword} ${text} (${step.actor}: ${step.member})`;
}

/**
 * `tell`, which says how far it got when it fails. `after` reads the whole
 * of what was told once it has ended well, and may refuse it.
 */
export function told(
  tell: () => void | Promise<void>,
  after?: (story: readonly Told[]) => void,
): () => Promise<void> {
  return async () => {
    story = [];
    try {
      await tell();
      after?.(story);
    } catch (error) {
      if (error instanceof Error && story.length > 0) {
        error.message += `\n\nThe way here:\n${story
          .map((told) => `  ${line(told)}`)
          .join('\n')}`;
      }
      throw error;
    }
  };
}

async function take<Answer>(
  keyword: 'Given' | 'When',
  text: string,
  step: Step<Answer>,
): Promise<Answer> {
  story.push({ keyword, text, step });
  return await step;
}

/**
 * A step taken before the test's own begin: what has already happened, by
 * someone's doing. In a path it is a step of the process as any other.
 */
export function Given<Answer>(
  state: string,
  step: Step<Answer>,
): Promise<Answer> {
  return take('Given', state, step);
}

/** A step of the test: one interaction, by the person who makes it. */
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
  story.push({ keyword: 'Then', text: outcome });
  return check();
}
