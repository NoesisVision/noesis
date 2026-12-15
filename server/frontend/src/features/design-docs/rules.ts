import {
  illustratedBy,
  kindOf,
  moduleOf,
  nameOf,
  parentOf,
} from '#/shared/model/element-id.ts';
import { modelWordOf } from '#/shared/ui/title-case.ts';
import type {
  DesignDocumentInput,
  DesignedRuleInput,
  DesignedScenarioInput,
} from '#backend/app/design-docs/design-doc.ts';
import type { RuleKind } from '#backend/app/system-model/system-model.ts';
import { type ChangeSetInput, idsIn, pointingRelations } from './change-set.ts';
import { type DesignDocFieldInput, valueOf } from './design-doc-field.ts';
import { GOVERNING_KINDS } from './relations.ts';

export const RULE_KINDS = [
  'validation',
  'state_change',
  'post',
  'computation',
  'coordination',
  'configuration',
] as const satisfies readonly RuleKind[];

export type RuleSet = ChangeSetInput<DesignedRuleInput, string>;
export type ScenarioSet = ChangeSetInput<DesignedScenarioInput, string>;

export function governorsOf(
  doc: DesignDocumentInput,
  ruleId: string,
): string[] {
  const governing = pointingRelations(doc).flatMap((relation) =>
    GOVERNING_KINDS.has(relation.kind) && relation.to === ruleId
      ? [relation.from]
      : [],
  );
  return [...new Set(governing)];
}

export function placesOf(doc: DesignDocumentInput, ruleId: string): string[] {
  const governors = governorsOf(doc, ruleId);
  return governors.length > 0 ? governors : [moduleOf(ruleId)];
}

export function rulesUnder(
  doc: DesignDocumentInput,
  elementId: string,
): RuleSet {
  const here = (id: string) => placesOf(doc, id).includes(elementId);
  return {
    added: doc.rules?.added?.filter(({ id }) => here(id)),
    modified: doc.rules?.modified?.filter(({ id }) => here(id)),
    removed: doc.rules?.removed?.filter(here),
  };
}

export function scenariosUnder(
  doc: DesignDocumentInput,
  illustratedId: string,
): ScenarioSet {
  const here = (id: string) => parentOf(id) === illustratedId;
  return {
    added: doc.scenarios?.added?.filter(({ id }) => here(id)),
    modified: doc.scenarios?.modified?.filter(({ id }) => here(id)),
    removed: doc.scenarios?.removed?.filter(here),
  };
}

export function rulesNamedIn(doc: DesignDocumentInput): string[] {
  const ids = new Set<string>(idsIn(doc.rules));
  for (const id of idsIn(doc.scenarios)) {
    const illustrated = illustratedBy(id);
    if (kindOf(illustrated) === 'rule') ids.add(illustrated);
  }
  return [...ids];
}

export function processesNamedIn(doc: DesignDocumentInput): string[] {
  const ids = new Set<string>(idsIn(doc.manualProcesses));
  for (const id of idsIn(doc.scenarios)) {
    const illustrated = illustratedBy(id);
    if (kindOf(illustrated) === 'manual_process') ids.add(illustrated);
  }
  for (const relation of pointingRelations(doc))
    if (relation.kind === 'manual_process_invokes_behavior')
      ids.add(relation.from);
  return [...ids];
}

export const ruleNameOf = (unit: {
  id: string;
  name?: DesignDocFieldInput<string>;
}): string => valueOf(unit.name) ?? nameOf(unit.id);

export const ruleKindLabelOf = (kind: string | null): string | null =>
  kind === null ? null : modelWordOf(kind);
