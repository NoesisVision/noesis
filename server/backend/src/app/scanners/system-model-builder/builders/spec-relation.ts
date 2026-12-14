import type { RelationOf } from './relation';
import type { Rules } from './rule';
import type { Scenarios } from './scenario';

/** `behavior_governs_rule` from the behavior of each rule (R12.4). */
export function governsRelationsOf(
  rules: Rules,
): RelationOf<'behavior_governs_rule'>[] {
  return [...rules.governedBy].map(([to, from]) => ({
    kind: 'behavior_governs_rule',
    from,
    to,
  }));
}

/** What each scenario illustrates (R12.7). */
export function illustratesRelationsOf(
  scenarios: Scenarios,
): (
  | RelationOf<'scenario_illustrates_rule'>
  | RelationOf<'scenario_illustrates_manual_process'>
)[] {
  return scenarios.illustrations.map(({ scenario, of }) =>
    of.kind === 'rule'
      ? { kind: 'scenario_illustrates_rule', from: scenario, to: of.id }
      : {
          kind: 'scenario_illustrates_manual_process',
          from: scenario,
          to: of.id,
        },
  );
}

/** What a process and its actors invoke, each once for a pair (R12.8). */
export function invokedBySpecsRelationsOf(
  scenarios: Scenarios,
): (
  | RelationOf<'manual_process_invokes_behavior'>
  | RelationOf<'actor_invokes_behavior'>
)[] {
  const byProcess = new Map<
    string,
    RelationOf<'manual_process_invokes_behavior'>
  >();
  const byActor = new Map<string, RelationOf<'actor_invokes_behavior'>>();
  for (const { process, actor, behavior } of scenarios.invocations) {
    byProcess.set(`${process}\n${behavior}`, {
      kind: 'manual_process_invokes_behavior',
      from: process,
      to: behavior,
    });
    if (actor === null) continue;
    byActor.set(`${actor}\n${behavior}`, {
      kind: 'actor_invokes_behavior',
      from: actor,
      to: behavior,
    });
  }
  return [...byProcess.values(), ...byActor.values()];
}
