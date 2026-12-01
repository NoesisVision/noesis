import { Step } from './process.ts';

/*
 * Someone in a process spec, in the role they play: `anna.do.file(period)`,
 * `marta.get.allRequests()`. The role is in the type, where the scanner
 * reads it as the actor of the step, and it says what they may call: `do`
 * and `get` hold the interactions open to the role, `cannot` the rest, for
 * a refusal to try.
 *
 * It names no application. A contract brings its commands, its queries and
 * what each role may do of them, and how each is carried out
 * (`test/contract/actors.ts`).
 */

/**
 * What someone acting as `Name` does to the application: the `Commands`
 * among what the role `May`.
 * @noesis actingAs
 */
export type Does<Name extends string, Commands, May extends PropertyKey> = {
  readonly actor: Name;
} & Pick<Commands, Extract<May, keyof Commands>>;

/**
 * What someone acting as `Name` sees of the application: the `Queries`
 * among what the role `May`.
 * @noesis actingAs
 */
export type Gets<Name extends string, Queries, May extends PropertyKey> = {
  readonly actor: Name;
} & Pick<Queries, Extract<May, keyof Queries>>;

/**
 * What the application does not let someone acting as `Name` do or see:
 * the `Interactions` that are not among what the role `May`.
 * @noesis actingAs
 */
export type Cannot<
  Name extends string,
  Interactions,
  May extends PropertyKey,
> = { readonly actor: Name } & Omit<Interactions, May>;

/** A person acting as `Name`, on one application. */
export interface Actor<
  Name extends string,
  Commands,
  Queries,
  May extends PropertyKey,
> {
  readonly do: Does<Name, Commands, May>;
  readonly get: Gets<Name, Queries, May>;
  readonly cannot: Cannot<Name, Commands & Queries, May>;
}

/**
 * What takes each step of `Members`: a function of the member's arguments
 * that answers what its step answers.
 */
export type Takes<Members> = {
  readonly [Member in keyof Members]: Members[Member] extends (
    ...args: infer Args
  ) => Step<infer Answer>
    ? (...args: Args) => Promise<Answer>
    : never;
};

type Take = (...args: unknown[]) => Promise<unknown>;

/**
 * Someone acting as `name`, who `may` make those of the interactions:
 * each call of a member makes a `Step` that `commands` or `queries` takes.
 */
export function actor<
  const Name extends string,
  Commands,
  Queries,
  May extends PropertyKey,
>(
  name: Name,
  may: readonly May[],
  commands: Takes<Commands>,
  queries: Takes<Queries>,
): Actor<Name, Commands, Queries, May> {
  const steps = (takes: object): [string, unknown][] =>
    Object.entries(takes).map(([member, take]: [string, Take]) => [
      member,
      (...args: unknown[]) => new Step(name, member, () => take(...args)),
    ]);

  const open = new Set<PropertyKey>(may);
  const those = (members: [string, unknown][], wanted: boolean) => ({
    actor: name,
    ...Object.fromEntries(
      members.filter(([member]) => open.has(member) === wanted),
    ),
  });

  const does = steps(commands);
  const gets = steps(queries);
  // The members are picked by name at runtime, as the types pick them.
  return {
    do: those(does, true),
    get: those(gets, true),
    cannot: those([...does, ...gets], false),
  } as Actor<Name, Commands, Queries, May>;
}
