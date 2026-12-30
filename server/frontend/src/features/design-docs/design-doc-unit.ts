import { kindInProseOf } from '#/shared/model/element-words.ts';
import type {
  DesignDocumentInput,
  DesignedActorInput,
  DesignedBehaviorInput,
  DesignedBuildingBlockInput,
  DesignedDomainModuleInput,
  DesignedManualProcessInput,
  DesignedProblemInput,
  DesignedRuleInput,
  DesignedScenarioInput,
} from '#backend/app/design-docs/design-doc.ts';
import {
  type DesignedExtendsInput,
  type DesignedInputInput,
  type DesignedOutputInput,
  type DesignedStateInput,
  RELATION_KIND_OF,
  type RelationPartKind,
} from './relations.ts';

export type ElementKind = 'module' | 'building_block' | 'behavior';

export type PeopleKind = 'actor' | 'manual_process';

export type OwnedPartKind = 'rule' | 'scenario';

type PartKind = OwnedPartKind | RelationPartKind;

export type UnitKind = 'problem' | ElementKind | PeopleKind | PartKind;

export interface PartOwner {
  kind: ElementKind;
  id: string;
  rule?: string;
}

export type UnitRef =
  | { kind: 'problem' | ElementKind | PeopleKind; id: string }
  | { kind: PartKind; id: string; owner: PartOwner };

export type UnitState = 'added' | 'modified' | 'removed' | 'unchanged';

interface UnitOf {
  problem: DesignedProblemInput;
  module: DesignedDomainModuleInput;
  building_block: DesignedBuildingBlockInput;
  behavior: DesignedBehaviorInput;
  actor: DesignedActorInput;
  manual_process: DesignedManualProcessInput;
  rule: DesignedRuleInput;
  scenario: DesignedScenarioInput;
  property: DesignedStateInput;
  parameter: DesignedInputInput;
  result: DesignedOutputInput;
  extends: DesignedExtendsInput;
}

export type Unit = UnitOf[UnitKind];

export const UNIT_LABEL: Record<UnitKind, string> = {
  problem: kindInProseOf('problem'),
  module: kindInProseOf('module'),
  building_block: kindInProseOf('building_block'),
  behavior: kindInProseOf('behavior'),
  actor: kindInProseOf('actor'),
  manual_process: kindInProseOf('manual_process'),
  rule: kindInProseOf('rule'),
  scenario: kindInProseOf('scenario'),
  property: 'property',
  parameter: 'input',
  result: 'output',
  extends: 'extended type',
};

export const COLLECTION_OF = {
  problem: 'problems',
  module: 'modules',
  building_block: 'buildingBlocks',
  behavior: 'behaviors',
  actor: 'actors',
  manual_process: 'manualProcesses',
} as const satisfies Record<
  'problem' | ElementKind | PeopleKind,
  keyof DesignDocumentInput
>;

export const PART_SET: Record<OwnedPartKind, string> = {
  rule: 'rules',
  scenario: 'scenarios',
};

export const ELEMENT_KINDS = ['module', 'building_block', 'behavior'] as const;

export const isRelationPart = (kind: UnitKind): kind is RelationPartKind =>
  kind in RELATION_KIND_OF;

export const isOwnedPart = (kind: UnitKind): kind is OwnedPartKind =>
  kind in PART_SET;

export const isPart = (kind: UnitKind): kind is PartKind =>
  kind in PART_SET || isRelationPart(kind);

export type UnitTarget =
  | {
      mode: 'add';
      kind: 'problem' | ElementKind | PeopleKind;
      parent: string | null;
    }
  | { mode: 'add'; kind: PartKind; owner: PartOwner }
  | { mode: 'edit'; ref: UnitRef };

export const kindOfTarget = (target: UnitTarget): UnitKind =>
  target.mode === 'add' ? target.kind : target.ref.kind;

export function refOfTarget(target: UnitTarget, id: string): UnitRef {
  if (target.mode === 'edit') return { ...target.ref, id } as UnitRef;
  return 'owner' in target
    ? { kind: target.kind, id, owner: target.owner }
    : { kind: target.kind, id };
}

export function ownerRefOf(ref: UnitRef): UnitRef | null {
  if (!('owner' in ref)) return null;
  const { owner } = ref;
  const element = { kind: owner.kind, id: owner.id };
  return owner.rule === undefined
    ? element
    : { kind: 'rule', id: owner.rule, owner: element };
}

export type DesignDocEdit =
  | { op: 'add'; ref: UnitRef; unit: Unit }
  | { op: 'write'; ref: UnitRef; unit: Unit }
  | { op: Removal; ref: UnitRef; type?: string }
  | { op: 'move'; ref: UnitRef; to: string | null }
  | { op: 'relocate'; from: UnitRef; ref: UnitRef; unit: Unit };

export type Removal = 'discard' | 'removeFromSystem' | 'restore';

export const isElement = (kind: UnitKind): kind is ElementKind =>
  (ELEMENT_KINDS as readonly UnitKind[]).includes(kind);

export const CONTAINED_KINDS = [...ELEMENT_KINDS, 'rule', 'scenario'] as const;

export type ContainedKind = (typeof CONTAINED_KINDS)[number];

export const SET_OF: Record<
  'problem' | ContainedKind,
  keyof DesignDocumentInput
> = {
  ...COLLECTION_OF,
  rule: 'rules',
  scenario: 'scenarios',
};
