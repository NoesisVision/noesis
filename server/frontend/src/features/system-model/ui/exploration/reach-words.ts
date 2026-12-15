import { type Reach, type SlotGroup } from '../../system-model-exploration.ts';

export const containsLabel = (name: string, count: number) =>
  `Show ${count === 1 ? 'the element' : `the ${count} elements`} ${name} contains`;

const shortKindOf = (kind: string) =>
  kind === 'building_block' ? 'block' : kind.replaceAll('_', ' ');

export const REORDER_DIAGRAM = 'Reorder diagram';

export const ONLY_THE_DESIGN = 'Only the design';

export const reorderLabel = (frame: { kind: string }) =>
  `Reorder ${shortKindOf(frame.kind)}`;

export const showParentLabel = (parent: { kind: string }) =>
  `Show parent ${shortKindOf(parent.kind)}`;

export const SLOT_GROUPS = [
  'state',
  'signature',
] as const satisfies readonly SlotGroup[];

export const SLOT_GROUP_WORD: Record<SlotGroup, string> = {
  state: 'state',
  signature: 'input and output',
};

export const hiddenSlotsWord = (groups: readonly SlotGroup[]) =>
  groups.map((group) => SLOT_GROUP_WORD[group]).join(', ');

export const REACH_ACTION = {
  contains: 'Contains',
  isPartOf: 'Part of',
  hasState: 'Has state',
  stateOf: 'State of',
  hasInput: 'Has input',
  inputOf: 'Input of',
  hasOutput: 'Has output',
  outputOf: 'Output of',
  extends: 'Extends',
  extendedBy: 'Extended by',
  invokes: 'Invokes',
  invokedBy: 'Invoked by',
  actorInvokes: 'Invokes',
  invokedByActor: 'Invoked by actor',
  ships: 'Ships',
  shippedIn: 'Shipped in',
  provides: 'Provides',
  providedBy: 'Provided by',
  places: 'Places',
  placedIn: 'Placed in',
  runs: 'Runs',
  runsOn: 'Runs on',
  dependsOn: 'Depends on',
  dependedOnBy: 'Depended on by',
} as const satisfies Record<Reach, string>;
