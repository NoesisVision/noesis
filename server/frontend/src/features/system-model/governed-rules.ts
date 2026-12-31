import type {
  ScannedRule,
  SystemModel,
} from '#backend/app/system-model/system-model.ts';

export type GovernedRules = ReadonlyMap<string, readonly ScannedRule[]>;

export function governedRulesOf({
  rules,
  relations,
}: Pick<SystemModel, 'rules' | 'relations'>): GovernedRules {
  const known = new Map<string, ScannedRule>(
    rules.map((rule) => [rule.id, rule]),
  );
  const governed = new Map<string, ScannedRule[]>();
  for (const relation of relations) {
    if (relation.kind !== 'behavior_governs_rule') continue;
    const rule = known.get(relation.to);
    if (rule !== undefined)
      governed.set(relation.from, [
        ...(governed.get(relation.from) ?? []),
        rule,
      ]);
  }
  return governed;
}

export function governedRuleOf(
  rules: GovernedRules,
  id: string,
): ScannedRule | undefined {
  for (const told of rules.values()) {
    const rule = told.find((each) => each.id === id);
    if (rule !== undefined) return rule;
  }
  return undefined;
}

export const ruleCountOf = (rules: GovernedRules, behavior: string): string => {
  const count = rules.get(behavior)?.length ?? 0;
  return count === 0 ? '' : `${count} rule${count === 1 ? '' : 's'}`;
};
