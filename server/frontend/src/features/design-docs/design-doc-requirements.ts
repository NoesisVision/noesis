import {
  BARE_ROW,
  type OutlineKind,
  type OutlineNode,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { kindInProseOf } from '#/shared/model/element-words.ts';
import type {
  DesignDocumentInput,
  DesignedNeedInput,
  DesignedRuleInput,
} from '#backend/app/design-docs/design-doc.ts';
import { type ChangeSetInput, findById, writtenIn } from './change-set.ts';
import { valueOf } from './design-doc-field.ts';
import { outlineOf, partKeyOf } from './design-doc-outline.ts';
import { ruleKindLabelOf, type ScenarioSet, scenariosUnder } from './rules.ts';

export interface RequirementsOutline {
  needs: { need: DesignedNeedInput; rules: TracedRule[] }[];
  designDecisions: TracedRule[];
  unaddressedNeeds: DesignedNeedInput[];
  summary: RequirementsSummary;
}

export interface RequirementsSummary {
  needs: number;
  rules: number;
  designDecisions: number;
  unaddressedNeeds: number;
  rulesWithoutVerification: number;
}

interface RulePlace {
  id: string;
  name: string;
  scenarios: ScenarioSet;
  element: { id: string; name: string; kind: OutlineKind };
  module: { id: string; name: string };
}

export type TracedRule = RulePlace &
  (
    | {
        change: 'added' | 'modified';
        rule: DesignedRuleInput;
        trace: string[] | null;
      }
    | { change: 'removed'; rule: null; trace: null }
  );

export type NeedsInput = ChangeSetInput<DesignedNeedInput, string> | undefined;

export const REQUIREMENTS_SUMMARY: readonly {
  key: keyof RequirementsSummary;
  one: string;
  many: string;
  gap: boolean;
}[] = [
  { key: 'needs', one: 'need', many: 'needs', gap: false },
  { key: 'rules', one: 'rule', many: 'rules', gap: false },
  {
    key: 'designDecisions',
    one: 'design decision',
    many: 'design decisions',
    gap: false,
  },
  {
    key: 'unaddressedNeeds',
    one: 'unaddressed need',
    many: 'unaddressed needs',
    gap: true,
  },
  {
    key: 'rulesWithoutVerification',
    one: 'rule without verification',
    many: 'rules without verification',
    gap: true,
  },
];

export const DESIGN_DECISION = 'Design decision';

export const DESIGN_DECISION_REASON = 'no need asks for it';

export const tracedTo = (needs: string[]): string =>
  needs.length === 0 ? DESIGN_DECISION : `Answers ${needs.join(', ')}`;

export const classificationOf = (rule: DesignedRuleInput): string | null =>
  ruleKindLabelOf(valueOf(rule.kind));

export const RULE_PLACE_KIND: Partial<Record<OutlineKind, string>> = {
  module: kindInProseOf('module'),
  building_block: kindInProseOf('building_block'),
  behavior: kindInProseOf('behavior'),
};

export const changesDetails = (traced: TracedRule): boolean =>
  traced.change === 'modified' &&
  (classificationOf(traced.rule) !== null ||
    valueOf(traced.rule.rationale) !== null);

export const needNameOf = (need: DesignedNeedInput): string =>
  valueOf(need.name) ?? need.id;

export const needNamesOf = (ids: string[], needs: NeedsInput): string[] =>
  ids.map((id) => {
    const need = findById(needs, id);
    return need === null ? id : needNameOf(need);
  });

export function requirementsOf(
  document: DesignDocumentInput,
  outline: readonly OutlineNode[] = outlineOf(document),
): RequirementsOutline {
  const needs = writtenIn(document.needs);
  const rules = [...tracedRules(document, outline)];
  const answering = (need: DesignedNeedInput) =>
    rules.filter(
      ({ rule }) =>
        rule !== null && (valueOf(rule.needs) ?? []).includes(need.id),
    );
  const stated = new Set(needs.map(({ id }) => id));
  const designDecisions = rules.filter(
    ({ rule }) =>
      rule === null ||
      !(valueOf(rule.needs) ?? []).some((id) => stated.has(id)),
  );
  const byNeed = needs.map((need) => ({ need, rules: answering(need) }));
  const unaddressedNeeds = byNeed
    .filter(({ rules: answered }) => answered.length === 0)
    .map(({ need }) => need);
  const live = rules.filter(({ change }) => change !== 'removed');
  return {
    needs: byNeed,
    designDecisions,
    unaddressedNeeds,
    summary: {
      needs: needs.length,
      rules: live.length,
      designDecisions: designDecisions.filter(
        ({ change }) => change !== 'removed',
      ).length,
      unaddressedNeeds: unaddressedNeeds.length,
      rulesWithoutVerification: live.filter(isUnverified).length,
    },
  };
}

const isUnverified = (traced: TracedRule): boolean =>
  traced.change === 'added' && writtenIn(traced.scenarios).length === 0;

function* tracedRules(
  document: DesignDocumentInput,
  outline: readonly OutlineNode[],
): Generator<TracedRule> {
  const byPath = new Map(outline.map((node) => [node.path, node]));
  const seen = new Set<string>();

  for (const node of outline) {
    if (node.kind !== 'rule' || node.parentPath === null) continue;
    const owner = byPath.get(node.parentPath);
    const id = partKeyOf(node);
    if (owner === undefined || seen.has(id)) continue;
    seen.add(id);
    const place = {
      ...placeOf(id, node.name, owner, byPath),
      scenarios: scenariosUnder(document, id),
    };
    if (node.change === 'removed') {
      yield { ...place, change: 'removed', rule: null, trace: null };
      continue;
    }
    const rule = findById(document.rules, id);
    if (rule === null) continue;
    const traced = valueOf(rule.needs);
    yield {
      ...place,
      change: node.change === 'added' ? 'added' : 'modified',
      rule,
      trace: traced === null ? null : needNamesOf(traced, document.needs),
    };
  }
}

function placeOf(
  id: string,
  name: string,
  owner: OutlineNode,
  byPath: Map<string, OutlineNode>,
): Omit<RulePlace, 'scenarios'> {
  let module: OutlineNode | undefined = owner;
  while (module !== undefined && module.kind !== 'module')
    module =
      module.parentPath === null ? undefined : byPath.get(module.parentPath);
  return {
    id,
    name,
    element: { id: owner.path, name: owner.name, kind: owner.kind },
    module: {
      id: module?.path ?? owner.path,
      name: module?.name ?? owner.name,
    },
  };
}

export const DESIGN_DECISIONS_PATH = 'decisions';
export const UNADDRESSED_NEEDS_PATH = 'unaddressed';

export const DESIGN_DECISIONS_TITLE = 'Design decisions';
export const UNADDRESSED_NEEDS_TITLE = 'Unaddressed needs';

export const NO_REQUIREMENTS = 'This design states no needs or rules yet.';

export const needPath = (needId: string, under?: string): string =>
  under === undefined ? `need:${needId}` : `${under}/need:${needId}`;

export const needRow = (
  need: DesignedNeedInput,
  added: ReadonlySet<string>,
  under?: string,
): OutlineNode => ({
  ...BARE_ROW,
  path: needPath(need.id, under),
  parentPath: under ?? null,
  kind: 'need',
  name: needNameOf(need),
  depth: under === undefined ? 0 : 1,
  change: added.has(need.id) ? 'added' : 'modified',
});

export const rulePath = (traced: TracedRule, under: string): string =>
  `${under}/rule:${traced.id}`;

export function requirementsTreeOf(
  requirements: RequirementsOutline,
  document: DesignDocumentInput,
): OutlineNode[] {
  const added = new Set(document.needs?.added?.map(({ id }) => id));
  const nodes: OutlineNode[] = [];
  const needNode = (need: DesignedNeedInput, under?: string) => {
    nodes.push(needRow(need, added, under));
  };
  const ruleNode = (traced: TracedRule, under: string) => {
    const pattern = traced.rule === null ? null : valueOf(traced.rule.kind);
    nodes.push({
      ...BARE_ROW,
      path: rulePath(traced, under),
      parentPath: under,
      kind: 'rule',
      name: traced.name,
      depth: 1,
      change: traced.change,
      pattern,
      patternLabel: ruleKindLabelOf(pattern),
    });
  };
  const groupNode = (path: string, name: string) => {
    nodes.push({ ...BARE_ROW, path, parentPath: null, kind: 'group', name });
  };

  for (const { need, rules } of requirements.needs) {
    needNode(need);
    for (const traced of rules) ruleNode(traced, needPath(need.id));
  }
  groupNode(DESIGN_DECISIONS_PATH, DESIGN_DECISIONS_TITLE);
  for (const traced of requirements.designDecisions)
    ruleNode(traced, DESIGN_DECISIONS_PATH);
  groupNode(UNADDRESSED_NEEDS_PATH, UNADDRESSED_NEEDS_TITLE);
  for (const need of requirements.unaddressedNeeds)
    needNode(need, UNADDRESSED_NEEDS_PATH);
  return nodes;
}
