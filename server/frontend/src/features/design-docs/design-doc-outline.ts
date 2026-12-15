import {
  drawsDiagram,
  inReadingOrder,
  type OutlineChange,
  type OutlineKind,
  type OutlineNode,
  patternLabelOf,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { kindOf, nameOf, parentOf } from '#/shared/model/element-id.ts';
import type {
  DesignDocumentInput,
  DesignedBehaviorInput,
  DesignedBuildingBlockInput,
  DesignedDomainModuleInput,
} from '#backend/app/design-docs/design-doc.ts';
import { type ChangeSetInput, named, pointingRelations } from './change-set.ts';
import { type DesignDocFieldInput, valueOf } from './design-doc-field.ts';
import { slotLabelOf } from './relations.ts';
import {
  placesOf,
  processesNamedIn,
  ruleKindLabelOf,
  ruleNameOf,
  rulesNamedIn,
  scenariosUnder,
} from './rules.ts';

export function outlineOf(document: DesignDocumentInput): OutlineNode[] {
  const nodes = new Map<string, OutlineNode>();
  addModules(nodes, document.modules);
  addBuildingBlocks(nodes, document.buildingBlocks);
  addBehaviors(nodes, document.behaviors);
  addActors(nodes, document);
  addManualProcesses(nodes, document);
  addRules(nodes, document);
  addProperties(nodes, document.relations);
  addImpliedAncestors(nodes);
  return inReadingOrder(nodes.values());
}

function addModules(
  nodes: Map<string, OutlineNode>,
  modules: ChangeSetInput<DesignedDomainModuleInput, string> | undefined,
): void {
  for (const [module, change] of named(modules)) {
    put(nodes, element(module.id, change, null, isDrawn(module)));
  }
  for (const id of modules?.removed ?? []) put(nodes, element(id, 'removed'));
}

function addBuildingBlocks(
  nodes: Map<string, OutlineNode>,
  blocks: ChangeSetInput<DesignedBuildingBlockInput, string> | undefined,
): void {
  for (const [block, change] of named(blocks)) {
    put(nodes, element(block.id, change, valueOf(block.type), isDrawn(block)));
  }
  for (const id of blocks?.removed ?? []) put(nodes, element(id, 'removed'));
}

function addBehaviors(
  nodes: Map<string, OutlineNode>,
  behaviors: ChangeSetInput<DesignedBehaviorInput, string> | undefined,
): void {
  for (const [behavior, change] of named(behaviors)) {
    put(nodes, element(behavior.id, change, null, isDrawn(behavior)));
  }
  for (const id of behaviors?.removed ?? []) put(nodes, element(id, 'removed'));
}

function addActors(
  nodes: Map<string, OutlineNode>,
  document: DesignDocumentInput,
): void {
  for (const [actor, change] of named(document.actors))
    put(nodes, element(actor.id, change));
  for (const id of document.actors?.removed ?? [])
    put(nodes, element(id, 'removed'));
  for (const relation of pointingRelations(document))
    if (relation.kind === 'actor_invokes_behavior')
      put(nodes, element(relation.from, 'unchanged'));
}

function addManualProcesses(
  nodes: Map<string, OutlineNode>,
  document: DesignDocumentInput,
): void {
  const processes = document.manualProcesses;
  const changes = new Map<string, OutlineChange>([
    ...[...named(processes)].map(
      ([process, change]) => [process.id, change] as const,
    ),
    ...(processes?.removed ?? []).map((id) => [id, 'removed'] as const),
  ]);
  for (const id of processesNamedIn(document)) {
    put(nodes, element(id, changes.get(id) ?? 'unchanged'));
    addScenarios(nodes, id, document, id);
  }
}

function addProperties(
  nodes: Map<string, OutlineNode>,
  relations: DesignDocumentInput['relations'],
): void {
  for (const [relation, change] of named(relations)) {
    if (relation.kind !== 'has_state') continue;
    const type = valueOf(relation.to);
    put(
      nodes,
      part(
        relation.from,
        'property',
        relation.name,
        change,
        type === null ? null : slotLabelOf(type, valueOf(relation.cardinality)),
      ),
    );
  }
  for (const key of relations?.removed ?? [])
    if (key.kind === 'has_state')
      put(nodes, part(key.from, 'property', key.name, 'removed'));
}

function addRules(
  nodes: Map<string, OutlineNode>,
  document: DesignDocumentInput,
): void {
  const rules = document.rules;
  const written = new Map(
    [...named(rules)].map(([rule, change]) => [rule.id, { rule, change }]),
  );
  const removed = new Set(rules?.removed ?? []);
  for (const id of rulesNamedIn(document)) {
    const found = written.get(id);
    const change: OutlineChange =
      found?.change ?? (removed.has(id) ? 'removed' : 'unchanged');
    const rows = placesOf(document, id);
    for (const place of rows) {
      if (kindOf(place) === 'manual_process')
        put(nodes, element(place, 'unchanged'));
      const node = part(
        place,
        'rule',
        id,
        change,
        found === undefined ? null : valueOf(found.rule.kind),
        found === undefined ? null : valueOf(found.rule.description),
        found === undefined ? nameOf(id) : ruleNameOf(found.rule),
      );
      put(nodes, node);
      addScenarios(nodes, node.path, document, id);
    }
  }
}

function addScenarios(
  nodes: Map<string, OutlineNode>,
  owner: string,
  document: DesignDocumentInput,
  illustratedId: string,
): void {
  const scenarios = scenariosUnder(document, illustratedId);
  for (const [scenario, change] of named(scenarios))
    put(
      nodes,
      part(
        owner,
        'scenario',
        scenario.id,
        change,
        null,
        valueOf(scenario.description),
        ruleNameOf(scenario),
      ),
    );
  for (const id of scenarios.removed ?? [])
    put(nodes, part(owner, 'scenario', id, 'removed', null, null, nameOf(id)));
}

function addImpliedAncestors(nodes: Map<string, OutlineNode>): void {
  const implied = new Map<string, OutlineNode>();
  const present = (path: string) => nodes.has(path) || implied.has(path);

  for (const node of nodes.values()) {
    let { parentPath } = node;
    while (parentPath !== null && !present(parentPath)) {
      const ancestor = element(parentPath, 'unchanged');
      implied.set(ancestor.path, ancestor);
      parentPath = ancestor.parentPath;
    }
  }
  for (const [path, ancestor] of implied) nodes.set(path, ancestor);
}

function put(nodes: Map<string, OutlineNode>, node: OutlineNode): void {
  if (!nodes.has(node.path)) nodes.set(node.path, node);
}

function isDrawn(designed: {
  definition?: DesignDocFieldInput<string>;
  diagram?: DesignDocFieldInput<string>;
}): boolean {
  return (
    valueOf(designed.diagram) !== null ||
    drawsDiagram(valueOf(designed.definition))
  );
}

function element(
  id: string,
  change: OutlineChange,
  pattern: string | null = null,
  hasDiagram = false,
): OutlineNode {
  return {
    path: id,
    parentPath: parentOf(id),
    elementId: id,
    kind: kindOf(id),
    name: nameOf(id),
    depth: 0,
    change,
    pattern,
    patternLabel: patternLabelOf(pattern),
    hasDiagram,
  };
}

function part(
  owner: string,
  kind: OutlineKind,
  key: string,
  change: OutlineChange,
  pattern: string | null = null,
  description: string | null | undefined = null,
  name: string = key,
): OutlineNode {
  return {
    path: partPathOf(owner, kind, key),
    parentPath: owner,
    elementId: null,
    kind,
    name,
    depth: 0,
    change,
    pattern,
    patternLabel: kind === 'rule' ? ruleKindLabelOf(pattern) : pattern,
    hasDiagram: drawsDiagram(description),
  };
}

const PART_MARK = '#';
const RULE_MARK = `${PART_MARK}rule:`;

export const partPathOf = (owner: string, kind: OutlineKind, key: string) =>
  `${owner}${PART_MARK}${kind}:${key}`;

export const partKeyOf = (node: OutlineNode): string => {
  const mark = `${PART_MARK}${node.kind}:`;
  return node.path.slice(node.path.lastIndexOf(mark) + mark.length);
};

export function ownerOfPart(parentPath: string): {
  elementId: string;
  rule: string | null;
} {
  const cut = parentPath.indexOf(RULE_MARK);
  if (cut === -1) return { elementId: parentPath, rule: null };
  return {
    elementId: parentPath.slice(0, cut),
    rule: parentPath.slice(cut + RULE_MARK.length),
  };
}
