import {
  BARE_ROW,
  type OutlineChange,
  type OutlineKind,
  type OutlineNode,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { nameOf } from '#/shared/model/element-id.ts';
import { kindInProseOf } from '#/shared/model/element-words.ts';
import type {
  DesignDocumentInput,
  DesignedDecisionInput,
  DesignedProblemInput,
  DesignedRuleInput,
} from '#backend/app/design-docs/design-doc.ts';
import {
  type ChangeSetInput,
  changed,
  findById,
  writtenIn,
} from './change-set.ts';
import { type DesignDocFieldInput, valueOf } from './design-doc-field.ts';
import { outlineOf, partKeyOf } from './design-doc-outline.ts';
import { decisionsSolving } from './design-doc-queries.ts';
import { ruleKindLabelOf, type ScenarioSet, scenariosUnder } from './rules.ts';

export interface RequirementsOutline {
  problems: StatedProblem[];
  otherDecisions: StatedDecision[];
  rules: PlacedRule[];
  unsolvedProblems: StatedProblem[];
  summary: RequirementsSummary;
}

export interface RequirementsSummary {
  problems: number;
  decisions: number;
  rules: number;
  unsolvedProblems: number;
  rulesWithoutVerification: number;
}

interface Stated<Item> {
  id: string;
  name: string;
  change: OutlineChange;
  written: Item | null;
}

export type StatedDecision = Stated<DesignedDecisionInput>;

export interface StatedProblem extends Stated<DesignedProblemInput> {
  decisions: StatedDecision[];
}

interface RulePlace {
  id: string;
  name: string;
  scenarios: ScenarioSet;
  element: { id: string; name: string; kind: OutlineKind };
  module: { id: string; name: string };
}

export type PlacedRule = RulePlace &
  (
    | { change: 'added' | 'modified'; rule: DesignedRuleInput }
    | { change: 'removed'; rule: null }
  );

export const REQUIREMENTS_SUMMARY: readonly {
  key: keyof RequirementsSummary;
  one: string;
  many: string;
  gap: boolean;
}[] = [
  { key: 'problems', one: 'problem', many: 'problems', gap: false },
  { key: 'decisions', one: 'decision', many: 'decisions', gap: false },
  { key: 'rules', one: 'rule', many: 'rules', gap: false },
  {
    key: 'unsolvedProblems',
    one: 'unsolved problem',
    many: 'unsolved problems',
    gap: true,
  },
  {
    key: 'rulesWithoutVerification',
    one: 'rule without verification',
    many: 'rules without verification',
    gap: true,
  },
];

export const classificationOf = (rule: DesignedRuleInput): string | null =>
  ruleKindLabelOf(valueOf(rule.kind));

export const RULE_PLACE_KIND: Partial<Record<OutlineKind, string>> = {
  module: kindInProseOf('module'),
  building_block: kindInProseOf('building_block'),
  behavior: kindInProseOf('behavior'),
};

export const changesDetails = (placed: PlacedRule): boolean =>
  placed.change === 'modified' &&
  (classificationOf(placed.rule) !== null ||
    valueOf(placed.rule.rationale) !== null);

export function requirementsOf(
  document: DesignDocumentInput,
  outline: readonly OutlineNode[] = outlineOf(document),
): RequirementsOutline {
  const decisions = statedIn(document.decisions);
  const decisionOf = new Map(decisions.map((one) => [one.id, one]));
  const problems = statedIn(document.problems).map((problem) => ({
    ...problem,
    decisions: decisionsSolving(document, problem.id).map(
      (id): StatedDecision =>
        decisionOf.get(id) ?? {
          id,
          name: nameOf(id),
          change: 'unchanged',
          written: null,
        },
    ),
  }));
  const placed = new Set(
    problems.flatMap((problem) => problem.decisions.map(({ id }) => id)),
  );
  const rules = [...placedRules(document, outline)];
  const live = rules.filter(({ change }) => change !== 'removed');
  const unsolvedProblems = problems.filter(
    (problem) => problem.change === 'added' && problem.decisions.length === 0,
  );
  return {
    problems,
    otherDecisions: decisions.filter(({ id }) => !placed.has(id)),
    rules,
    unsolvedProblems,
    summary: {
      problems: problems.filter(isLive).length,
      decisions: decisions.filter(isLive).length,
      rules: live.length,
      unsolvedProblems: unsolvedProblems.length,
      rulesWithoutVerification: live.filter(isUnverified).length,
    },
  };
}

const isLive = ({ change }: { change: OutlineChange }): boolean =>
  change !== 'removed';

const statedIn = <
  Item extends { id: string; name?: DesignDocFieldInput<string> },
>(
  set: ChangeSetInput<Item, string> | undefined,
): Stated<Item>[] =>
  [...changed(set)].map(([item, change]) =>
    typeof item === 'string'
      ? { id: item, name: nameOf(item), change, written: null }
      : {
          id: item.id,
          name: valueOf(item.name) ?? nameOf(item.id),
          change,
          written: item,
        },
  );

const isUnverified = (placed: PlacedRule): boolean =>
  placed.change === 'added' && writtenIn(placed.scenarios).length === 0;

function* placedRules(
  document: DesignDocumentInput,
  outline: readonly OutlineNode[],
): Generator<PlacedRule> {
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
      yield { ...place, change: 'removed', rule: null };
      continue;
    }
    const rule = findById(document.rules, id);
    if (rule === null) continue;
    yield {
      ...place,
      change: node.change === 'added' ? 'added' : 'modified',
      rule,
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

export const OTHER_DECISIONS_PATH = 'decisions';
export const RULES_PATH = 'rules';
export const UNSOLVED_PROBLEMS_PATH = 'unsolved';

export const OTHER_DECISIONS_TITLE = 'Other decisions';
export const RULES_TITLE = 'Rules';
export const UNSOLVED_PROBLEMS_TITLE = 'Unsolved problems';

export const NO_REQUIREMENTS =
  'This design states no problems, decisions or rules yet.';

export const problemPath = (problemId: string, under?: string): string =>
  under === undefined
    ? `problem:${problemId}`
    : `${under}/problem:${problemId}`;

export const decisionPath = (decisionId: string, under: string): string =>
  `${under}/decision:${decisionId}`;

export const rulePath = (ruleId: string): string =>
  `${RULES_PATH}/rule:${ruleId}`;

export function requirementPathOf(
  document: DesignDocumentInput,
  id: string,
): string | null {
  const { problems, otherDecisions } = requirementsOf(document, []);
  if (problems.some((problem) => problem.id === id)) return problemPath(id);
  const solved = problems.find(({ decisions }) =>
    decisions.some((decision) => decision.id === id),
  );
  if (solved !== undefined) return decisionPath(id, problemPath(solved.id));
  return otherDecisions.some((decision) => decision.id === id)
    ? decisionPath(id, OTHER_DECISIONS_PATH)
    : null;
}

export function requirementsTreeOf(
  requirements: RequirementsOutline,
): OutlineNode[] {
  const nodes: OutlineNode[] = [];
  const problemNode = (
    { id, name, change }: StatedProblem,
    under: string | null,
  ) => {
    nodes.push({
      ...BARE_ROW,
      path: problemPath(id, under ?? undefined),
      parentPath: under,
      kind: 'problem',
      name,
      depth: under === null ? 0 : 1,
      change,
    });
  };
  const decisionNode = (
    { id, name, change }: StatedDecision,
    under: string,
  ) => {
    nodes.push({
      ...BARE_ROW,
      path: decisionPath(id, under),
      parentPath: under,
      kind: 'decision',
      name,
      depth: 1,
      change,
    });
  };
  const groupNode = (path: string, name: string) => {
    nodes.push({ ...BARE_ROW, path, parentPath: null, kind: 'group', name });
  };

  for (const problem of requirements.problems) {
    problemNode(problem, null);
    for (const decision of problem.decisions)
      decisionNode(decision, problemPath(problem.id));
  }
  if (requirements.otherDecisions.length > 0) {
    groupNode(OTHER_DECISIONS_PATH, OTHER_DECISIONS_TITLE);
    for (const decision of requirements.otherDecisions)
      decisionNode(decision, OTHER_DECISIONS_PATH);
  }
  groupNode(RULES_PATH, RULES_TITLE);
  for (const placed of requirements.rules) {
    const pattern = placed.rule === null ? null : valueOf(placed.rule.kind);
    nodes.push({
      ...BARE_ROW,
      path: rulePath(placed.id),
      parentPath: RULES_PATH,
      kind: 'rule',
      name: placed.name,
      depth: 1,
      change: placed.change,
      pattern,
      patternLabel: ruleKindLabelOf(pattern),
    });
  }
  groupNode(UNSOLVED_PROBLEMS_PATH, UNSOLVED_PROBLEMS_TITLE);
  for (const problem of requirements.unsolvedProblems)
    problemNode(problem, UNSOLVED_PROBLEMS_PATH);
  return nodes;
}
