import { createContext, useContext, useMemo } from 'react';
import type { OutlineChange } from '#/features/design-docs/element-reader.ts';
import { createStore, type Store, useStoreValue } from '#/shared/store.ts';
import type { CallIndex } from '../../call-sequence.ts';
import type {
  Badge,
  DrawnRelationKind,
  ExploredElement,
  ModelSlots,
  Neighbours,
  SlotGroup,
  SlotsHidden,
  SteppingBack,
} from '../../system-model-exploration.ts';
import type { CanvasPoint } from './place-locally.ts';

export interface SelectionReading {
  selected: ReadonlySet<string>;
  related: ReadonlySet<string>;
  path: ReadonlySet<string>;
}

const NO_SELECTION: SelectionReading = {
  selected: new Set(),
  related: new Set(),
  path: new Set(),
};

export const ExplorationSelectionContext = createContext<
  Store<SelectionReading>
>(createStore(NO_SELECTION));

export interface ExplorationReading {
  badges: ReadonlyMap<string, readonly Badge[]>;
  changes: ReadonlyMap<string, OutlineChange>;
  noOutput: ReadonlySet<string>;
  stepping: SteppingBack;
  slots: ModelSlots;
  onGoTo: (id: string) => void;
  onInto: (id: string) => boolean;
  onSelect: (id: string, adding: boolean) => void;
  onLetGo: () => void;
  drawn: ReadonlySet<string>;
  neighbours: ReadonlyMap<string, Neighbours>;
  elements: ReadonlyMap<string, ExploredElement>;
  onShow: (
    ids: readonly string[],
    shown: boolean,
    from: string,
    arrange?: boolean,
    at?: CanvasPoint,
    bySlot?: boolean,
  ) => void;
  onDraw: (relation: DrawnRelationKind) => void;
  onArrange: (id: string) => void;
  slotGroups: ReadonlyMap<string, readonly SlotGroup[]>;
  slotsHidden: SlotsHidden;
  onToggleSlots: (id: string, group: SlotGroup) => void;
  calls: CallIndex;
  onSequence: (id: string) => void;
  onRelations: (id: string) => void;
  onArchitecture: (id: string) => void;
  boundaries: ReadonlyMap<string, readonly string[]>;
  onBoundary: (id: string) => void;
}

export const ExplorationReadingContext = createContext<ExplorationReading>({
  badges: new Map(),
  changes: new Map(),
  noOutput: new Set(),
  stepping: { steppedBackFrom: new Map(), hollowFrom: new Map() },
  slots: { of: new Map(), behaviors: new Map() },
  onGoTo: () => {},
  onInto: () => false,
  onSelect: () => {},
  onLetGo: () => {},
  drawn: new Set(),
  neighbours: new Map(),
  elements: new Map(),
  onShow: () => {},
  onDraw: () => {},
  onArrange: () => {},
  slotGroups: new Map(),
  slotsHidden: { state: new Set(), signature: new Set() },
  onToggleSlots: () => {},
  calls: { invokes: new Map(), invokedBy: new Map(), held: new Map() },
  onSequence: () => {},
  onRelations: () => {},
  onArchitecture: () => {},
  boundaries: new Map(),
  onBoundary: () => {},
});

export function useCardActions() {
  const {
    drawn,
    neighbours,
    elements,
    onShow,
    onDraw,
    onArrange,
    slotGroups,
    slotsHidden,
    onToggleSlots,
    calls,
    onSequence,
    onRelations,
    onArchitecture,
    boundaries,
    onBoundary,
  } = useContext(ExplorationReadingContext);
  return {
    calls,
    onSequence,
    onRelations,
    onArchitecture,
    boundaries,
    onBoundary,
    drawn,
    neighbours,
    elements,
    onShow,
    onDraw,
    onArrange,
    slotGroups,
    slotsHidden,
    onToggleSlots,
  };
}

const standingOf = (
  { selected, related, path }: SelectionReading,
  id: string,
): 'selected' | 'path' | 'related' | undefined => {
  if (selected.has(id)) return 'selected';
  if (path.has(id)) return 'path';
  return related.has(id) ? 'related' : undefined;
};

export function useSelectionState(id: string) {
  const selection = useContext(ExplorationSelectionContext);
  const { onSelect, onLetGo } = useContext(ExplorationReadingContext);
  const state = useStoreValue(selection, (now) => standingOf(now, id));
  return { state, onSelect, onLetGo };
}

export function useSelectedAmong(ids: readonly string[]): ReadonlySet<string> {
  const selection = useContext(ExplorationSelectionContext);
  const held = useStoreValue(selection, ({ selected }) =>
    selected.size === 0 ? '' : ids.filter((id) => selected.has(id)).join('\n'),
  );
  return useMemo(() => new Set(held === '' ? [] : held.split('\n')), [held]);
}

export function holdersOf(
  ids: ReadonlySet<string>,
  elements: ReadonlyMap<string, ExploredElement>,
): ReadonlySet<string> {
  const holders = new Set<string>();
  for (const id of ids) {
    const element = elements.get(id);
    if (element?.kind !== 'behavior' || element.container === null) continue;
    if (!ids.has(element.container)) holders.add(element.container);
  }
  return holders;
}

export function pathTo(
  ids: ReadonlySet<string>,
  elements: ReadonlyMap<string, ExploredElement>,
): ReadonlySet<string> {
  const path = new Set<string>();
  for (const id of ids) {
    let parent = elements.get(id)?.container ?? null;
    while (parent !== null && !path.has(parent)) {
      path.add(parent);
      parent = elements.get(parent)?.container ?? null;
    }
  }
  return path;
}
