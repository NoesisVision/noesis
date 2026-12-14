import { type BehaviorId, ModuleId, RuleId } from '#backend/app/element-id';
import type {
  ScannedRule,
  SourceLocation,
} from '#backend/app/system-model/system-model';
import type { NodeId } from '../../code-parsers/code-model';
import { locationOrNull } from '../shared/source-location';
import type { BuildContext } from './build-context';
import type { SpecBehaviors } from './spec-behavior';
import {
  DroppedSpecs,
  reportAt,
  type SpecElements,
  sourceOf,
  specEntriesOf,
  specNameOf,
} from './spec-element';

export type Rules = SpecElements<RuleId, ScannedRule> & {
  /** The behavior that governs each rule. */
  readonly governedBy: ReadonlyMap<RuleId, BehaviorId>;
  /** Where each rule is declared, for a report about it; null when unknown. */
  locationOf(rule: RuleId): SourceLocation | null;
};

/**
 * A field of a spec that declares a rule (R12.4): `rule|<module of its
 * behavior>.<name>`, governed by its behavior. Two fields that give one id
 * are one rule when they agree on kind and behavior; else the first in node
 * id order wins. A rule without a behavior of the scan is dropped (D12).
 */
export function rulesOf(
  behaviors: SpecBehaviors,
  context: BuildContext,
): Rules {
  const dropped = new DroppedSpecs();
  const records = new Map<RuleId, ScannedRule>();
  const governedBy = new Map<RuleId, BehaviorId>();
  const locations = new Map<RuleId, SourceLocation | null>();
  const byNode = new Map<NodeId, RuleId>();
  const entries = specEntriesOf(
    (specs) => specs.rules,
    'rule',
    dropped,
    context,
  );
  for (const found of entries) {
    const { entry, artifact, declaration } = found;
    const location = declaration === null ? null : locationOrNull(declaration);
    if (entry.behavior === null) {
      dropped.add(entry.node, 'which has no behavior');
      reportAt(
        `${entry.node}: the rule has no behavior; dropped`,
        declaration,
        context,
      );
      continue;
    }
    const behavior = behaviors.of(entry.behavior, artifact, location);
    if (behavior === null) {
      dropped.add(entry.node, 'whose behavior is no behavior of the scan');
      continue;
    }
    const name = specNameOf(found, 'rule', context);
    if (name === null) {
      dropped.add(entry.node, 'whose name is no element name');
      continue;
    }
    const id = RuleId.within(ModuleId.containing(behavior), name);
    const first = records.get(id);
    if (first === undefined) {
      records.set(id, {
        id,
        name,
        kind: entry.kind,
        description: null,
        source: sourceOf(declaration),
      });
      governedBy.set(id, behavior);
      locations.set(id, location);
    } else if (first.kind !== entry.kind || governedBy.get(id) !== behavior) {
      dropped.add(
        entry.node,
        `which disagrees with the rule ${id} declared before it`,
      );
      reportAt(
        `${entry.node}: the rule ${id} is declared before with another kind or behavior; dropped`,
        declaration,
        context,
      );
      continue;
    }
    byNode.set(entry.node, id);
  }
  return {
    records: [...records.values()],
    ofNode: (node) => byNode.get(node) ?? null,
    whyNot: (node) => dropped.reasonOf(node),
    governedBy,
    locationOf: (rule) => locations.get(rule) ?? null,
  };
}
