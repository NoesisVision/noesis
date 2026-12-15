import { hasCalls } from '../../call-sequence.ts';
import {
  CHAIN_REACHES,
  type ChainReach,
  chainOf,
  isOwnSlotReach,
  isSlotReach,
  type Reach,
  REACHES,
} from '../../system-model-exploration.ts';
import { useCardActions } from './exploration-reading.ts';
import type { CanvasPoint } from './place-locally.ts';

type Reading = Pick<
  ReturnType<typeof useCardActions>,
  'drawn' | 'neighbours' | 'elements' | 'slotGroups' | 'calls'
>;

export const hasSequence = (id: string, { calls }: Pick<Reading, 'calls'>) =>
  hasCalls(calls, id);

interface Reaching {
  missing: { each: Reach; missing: string[] }[] | null;
  chains: { each: ChainReach; missing: string[] }[];
}

const offered = (reach: Reach) => !isOwnSlotReach(reach);

const known = new WeakMap<
  ReadonlySet<string>,
  { reading: Reading; cards: Map<string, Reaching> }
>();

function reachingOf(id: string, reading: Reading): Reaching {
  const { drawn, neighbours, elements } = reading;
  let kept = known.get(drawn);
  if (
    kept === undefined ||
    kept.reading.neighbours !== neighbours ||
    kept.reading.elements !== elements
  ) {
    kept = { reading, cards: new Map() };
    known.set(drawn, kept);
  }
  let card = kept.cards.get(id);
  if (card === undefined) {
    const reach = neighbours.get(id);
    card = {
      missing:
        reach === undefined
          ? null
          : REACHES.filter(offered)
              .map((each) => ({
                each,
                missing: reach[each].filter((other) => !drawn.has(other)),
              }))
              .filter(({ missing }) => missing.length > 0),
      chains: CHAIN_REACHES.filter(offered)
        .map((each) => ({
          each,
          missing: chainOf(neighbours, elements, id, each).filter(
            (other) => !drawn.has(other),
          ),
        }))
        .filter(({ missing }) => missing.length > 0),
    };
    kept.cards.set(id, card);
  }
  return card;
}

export function useMissing(id: string) {
  return reachingOf(id, useCardActions()).missing;
}

export function useMissingParent(id: string) {
  const reading = useCardActions();
  const [parent] =
    reachingOf(id, reading).missing?.find(({ each }) => each === 'isPartOf')
      ?.missing ?? [];
  return parent === undefined ? null : (reading.elements.get(parent) ?? null);
}

export function hasNodeMenu(id: string, holds: boolean, reading: Reading) {
  const { missing, chains } = reachingOf(id, reading);
  return (
    holds ||
    (missing?.length ?? 0) > 0 ||
    chains.length > 0 ||
    reading.slotGroups.has(id) ||
    hasSequence(id, reading)
  );
}

export function useAdd(
  id: string,
  reach: Reach,
  at: CanvasPoint | null = null,
) {
  const { onShow } = useCardActions();
  return (ids: string[]) =>
    at !== null && reach === 'contains'
      ? onShow(ids, true, id, false, at)
      : onShow(
          ids,
          true,
          id,
          reach === 'contains',
          undefined,
          isSlotReach(reach),
        );
}

export function useChains(id: string) {
  return reachingOf(id, useCardActions()).chains;
}
