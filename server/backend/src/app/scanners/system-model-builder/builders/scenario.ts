import {
  type ActorId,
  type BehaviorId,
  type ManualProcessId,
  type RuleId,
  ScenarioId,
} from '#backend/app/element-id';
import type {
  ScannedScenario,
  ScenarioExamples,
} from '#backend/app/system-model/system-model';
import type { SpecScenario } from '../../code-parsers/code-model';
import { toSourceLocation } from '../shared/source-location';
import type { Actors } from './actor';
import type { BuildContext } from './build-context';
import type { ManualProcesses } from './manual-process';
import type { Rules } from './rule';
import type { SpecBehaviors } from './spec-behavior';
import {
  DroppedSpecs,
  reportAt,
  type SpecEntry,
  sourceOf,
  specEntriesOf,
  specNameOf,
} from './spec-element';

/** What a scenario illustrates. */
type Illustrated =
  | { readonly kind: 'rule'; readonly id: RuleId }
  | { readonly kind: 'manualProcess'; readonly id: ManualProcessId };

/** A step of a process scenario that runs a behavior, with its actor if it names one. */
interface Invocation {
  readonly process: ManualProcessId;
  readonly actor: ActorId | null;
  readonly behavior: BehaviorId;
}

export interface Scenarios {
  readonly records: readonly ScannedScenario[];
  readonly illustrations: readonly {
    readonly scenario: ScenarioId;
    readonly of: Illustrated;
  }[];
  readonly invocations: readonly Invocation[];
}

interface Declared {
  readonly rules: Rules;
  readonly manualProcesses: ManualProcesses;
  readonly actors: Actors;
}

/**
 * A test method that returns a scenario (R12.7):
 * `scenario|<what it illustrates>.<name>`, with its steps and examples. A
 * step of a process scenario that names a behavior invokes it (R12.8). A
 * rule with no scenario is reported.
 */
export function scenariosOf(
  declared: Declared,
  behaviors: SpecBehaviors,
  context: BuildContext,
): Scenarios {
  const records = new Map<ScenarioId, ScannedScenario>();
  const illustrations: Scenarios['illustrations'][number][] = [];
  const invocations: Invocation[] = [];
  const entries = specEntriesOf(
    (specs) => specs.scenarios,
    'scenario',
    new DroppedSpecs(),
    context,
  );
  for (const found of entries) {
    const { entry, declaration } = found;
    const of = illustratedBy(entry, declared);
    if (of === null) {
      const { element, node } = entry.illustrates;
      const why =
        element === 'rule'
          ? declared.rules.whyNot(node)
          : declared.manualProcesses.whyNot(node);
      reportAt(
        `${entry.node}: the scenario illustrates ${node}, ${why}; dropped`,
        declaration,
        context,
      );
      continue;
    }
    const name = specNameOf(found, 'scenario', context);
    if (name === null) continue;
    const id = ScenarioId.within(of.id, name);
    if (records.has(id)) {
      reportAt(
        `${entry.node}: the scenario ${id} is declared before; dropped`,
        declaration,
        context,
      );
      continue;
    }
    if (entry.steps.length === 0) {
      reportAt(
        `${entry.node}: the scenario has no step; dropped`,
        declaration,
        context,
      );
      continue;
    }
    records.set(id, {
      id,
      name,
      description: null,
      source: sourceOf(declaration),
      steps: entry.steps.map(({ kind, text }) => ({ kind, text })),
      examples: examplesOf(found, context),
    });
    illustrations.push({ scenario: id, of });
    if (of.kind === 'manualProcess') {
      invocations.push(
        ...invocationsOf(found, of.id, declared.actors, behaviors, context),
      );
    }
  }
  reportRulesWithoutScenario(declared.rules, illustrations, context);
  return { records: [...records.values()], illustrations, invocations };
}

function illustratedBy(
  { illustrates }: SpecScenario,
  { rules, manualProcesses }: Declared,
): Illustrated | null {
  if (illustrates.element === 'rule') {
    const id = rules.ofNode(illustrates.node);
    return id === null ? null : { kind: 'rule', id };
  }
  const id = manualProcesses.ofNode(illustrates.node);
  return id === null ? null : { kind: 'manualProcess', id };
}

/** The steps that run a behavior of the scan; every step keeps its text. */
function invocationsOf(
  { entry, artifact }: SpecEntry<SpecScenario>,
  process: ManualProcessId,
  actors: Actors,
  behaviors: SpecBehaviors,
  context: BuildContext,
): Invocation[] {
  const invocations: Invocation[] = [];
  for (const step of entry.steps) {
    if (step.behavior === null) continue;
    const at = toSourceLocation(step.location);
    const behavior = behaviors.of(step.behavior, artifact, at);
    if (behavior === null) continue;
    const actor = step.actor === null ? null : actors.ofNode(step.actor);
    if (step.actor !== null && actor === null) {
      context.diagnostics.infoAt(
        `${entry.node}: the step "${step.text}" names the actor ${step.actor}, ${actors.whyNot(step.actor)}; no actor invokes its behavior`,
        at,
      );
    }
    invocations.push({ process, actor, behavior });
  }
  return invocations;
}

function examplesOf(
  { entry, declaration }: SpecEntry<SpecScenario>,
  context: BuildContext,
): ScenarioExamples | null {
  const { examples } = entry;
  if (examples === null) return null;
  const { header, rows } = examples;
  if (
    header.length > 0 &&
    rows.length > 0 &&
    rows.every((row) => row.length === header.length)
  ) {
    return { header, rows };
  }
  reportAt(
    `${entry.node}: the examples of the scenario are no table of rows as long as the header; left out`,
    declaration,
    context,
  );
  return null;
}

function reportRulesWithoutScenario(
  rules: Rules,
  illustrations: Scenarios['illustrations'],
  context: BuildContext,
): void {
  const illustrated = new Set(
    illustrations.flatMap(({ of }) => (of.kind === 'rule' ? [of.id] : [])),
  );
  for (const rule of rules.records) {
    if (illustrated.has(rule.id)) continue;
    context.diagnostics.infoAt(
      `${rule.id} has no scenario`,
      rules.locationOf(rule.id),
    );
  }
}
