import { describe, it } from 'bun:test';
import { told } from './steps.ts';

/*
 * How a block spec and a step spec are told, in the system model's own
 * shape: a behavior governs rules, and scenarios illustrate a rule.
 *
 *   behavior<Commands>('file', () => {
 *     rule.validation('a request stays within the yearly allowance', () => {
 *       scenario('refuses more days than are left', async () => { … });
 *     });
 *   });
 *
 * Nothing the scanner needs is in a title. The behavior is a member of a
 * type, which the compiler checks; a rule's kind is the member of `rule`
 * it is told with; and the scanner knows the three by the tags on their
 * declarations here. A spec carries no tag.
 */

type Callable = (...args: never[]) => unknown;

/** Whether `Type` is `any`, which is what an owner nobody named infers to. */
type IsAny<Type> = 0 extends 1 & Type ? true : false;

/** The members of `Owner` that can be called. */
type Behaviors<Owner> = {
  [Member in keyof Owner]: IsAny<Owner[Member]> extends true
    ? never
    : Owner[Member] extends Callable
      ? Member
      : never;
}[keyof Owner] &
  string;

/** The kinds of rule the system model has, spelt as it spells them. */
export type RuleKind =
  | 'validation'
  | 'state_change'
  | 'post'
  | 'computation'
  | 'coordination'
  | 'configuration';

declare const kind: unique symbol;

/**
 * A rule of `Kind` and the scenarios that illustrate it. The scanner reads
 * `Kind` from the type; nothing of it is left at runtime.
 * @noesis suite rule
 */
export type Rule<Kind extends RuleKind> = ((
  name: string,
  scenarios: () => void,
) => void) & { readonly [kind]?: Kind };

/** A rule, told by its kind: `rule.validation('…', () => { … })`. */
export interface Rules {
  /** What is refused, and when. */
  readonly validation: Rule<'validation'>;
  /** What becomes of the state. */
  readonly stateChange: Rule<'state_change'>;
  /** What holds once the behavior has ended. */
  readonly post: Rule<'post'>;
  /** How a value is worked out. */
  readonly computation: Rule<'computation'>;
  /** What must agree with something else. */
  readonly coordination: Rule<'coordination'>;
  /** A value someone has set. */
  readonly configuration: Rule<'configuration'>;
}

/** Where the spec being read stands: in a behavior, and in a rule of it. */
interface Place {
  readonly behavior: string;
  readonly rule?: string;
}

let place: Place | undefined;

/** `tell`, read as standing at `at`. */
function within(at: Place, tell: () => void): () => void {
  return () => {
    const outer = place;
    place = at;
    try {
      tell();
    } finally {
      place = outer;
    }
  };
}

/**
 * What a block does, and the rules that govern it: `member` of `Owner`,
 * which is named as a type argument. `Owner` is the block, the class for a
 * static member (`typeof LeaveRequestAggregate`), a module for a function
 * of it (`typeof api`), or a contract, whose member says in its type which
 * block it reaches (`Reaches`).
 * @noesis suite behavior
 */
export function behavior<Owner = never>(
  member: Behaviors<Owner>,
  rules: () => void,
): void {
  if (place !== undefined) {
    throw new Error(
      `The behavior ${member} is told inside ${place.behavior}; a behavior stands in none`,
    );
  }
  describe(member, within({ behavior: member }, rules));
}

function ruleOf<Kind extends RuleKind>(kind: Kind): Rule<Kind> {
  return (name, scenarios) => {
    const at = place;
    if (at === undefined || at.rule !== undefined) {
      throw new Error(
        `The rule "${name}" stands in no behavior; it is told inside behavior(…)`,
      );
    }
    describe(`${kind}: ${name}`, within({ ...at, rule: name }, scenarios));
  };
}

export const rule: Rules = {
  validation: ruleOf('validation'),
  stateChange: ruleOf('state_change'),
  post: ruleOf('post'),
  computation: ruleOf('computation'),
  coordination: ruleOf('coordination'),
  configuration: ruleOf('configuration'),
};

/**
 * One example of the rule it stands in, told in `Given`, `When` and `Then`.
 * Where its `When` is a step of a contract (`steps.ts`), that step is the
 * behavior the scenario stands in: any other member fails the scenario.
 * @noesis test scenario
 */
export function scenario(
  name: string,
  steps: () => void | Promise<void>,
): void {
  const at = place;
  if (at?.rule === undefined) {
    throw new Error(
      `The scenario "${name}" stands in no rule; it is told inside rule.<kind>(…)`,
    );
  }
  it(
    name,
    told(steps, (story) => {
      for (const { keyword, text, step } of story) {
        if (keyword !== 'When' || step === undefined) continue;
        if (step.member !== at.behavior) {
          throw new Error(
            `A scenario of ${at.behavior} takes ${step.member} in "When ${text}"; ` +
              'its When is the behavior, and anything else is a Given or a check inside a Then',
          );
        }
      }
    }),
  );
}
