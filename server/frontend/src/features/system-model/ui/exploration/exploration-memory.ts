import {
  type ElementChoice,
  NOTHING_CHOSEN,
} from '../../system-model-exploration.ts';

const KEY = 'noesis.systemModel.exploration.elements';

interface Stored {
  shown: string[];
  added: string[];
  removed: string[];
  bySlot?: string[];
}

export function recallChoice(): ElementChoice {
  const stored = readStored();
  if (stored === null) return NOTHING_CHOSEN;
  return {
    shown: new Set(),
    picks: {
      added: new Set(stored.added),
      removed: new Set(stored.removed),
      bySlot: new Set(stored.bySlot),
    },
  };
}

export function rememberChoice({ shown, picks }: ElementChoice): void {
  const stored: Stored = {
    shown: [...shown],
    added: [...picks.added],
    removed: [...picks.removed],
    bySlot: [...(picks.bySlot ?? [])],
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stored));
  } catch {}
}

const isNames = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((each) => typeof each === 'string');

function readStored(): Stored | null {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const shown: unknown = Reflect.get(parsed, 'shown');
    const added: unknown = Reflect.get(parsed, 'added');
    const removed: unknown = Reflect.get(parsed, 'removed');
    const bySlot: unknown = Reflect.get(parsed, 'bySlot');
    return isNames(shown) &&
      isNames(added) &&
      isNames(removed) &&
      (bySlot === undefined || isNames(bySlot))
      ? { shown, added, removed, bySlot }
      : null;
  } catch {
    return null;
  }
}
