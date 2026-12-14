import { byIdOf } from '#/shared/collections.ts';
import type { GraphInDetail } from './exploration-detail.ts';
import type {
  DrawnElement,
  DrawnRelation,
  ExplorationGraph,
} from './exploration-graph.ts';
import {
  DRAWN_RELATIONS,
  type DrawnRelationKind,
} from './exploration-relations.ts';

/*
 * The relations that cross a module's border are not drawn card to card:
 * the lines would run the length of the canvas, over every module between.
 * Each such relation is read up to the two modules it joins — the two just
 * inside the deepest module both its ends stand in, or the blocks there —
 * and all the relations between one such pair are drawn as one line, a
 * bundle, which says how many of each kind it carries. Inside one module a
 * relation is still drawn card to card.
 */

/** All the relations between two frames, drawn as one line. */
export interface Bundle {
  /** The same for either way round. */
  id: string;
  /** Its two ends, as drawn: a module, or a block standing beside one. */
  ends: readonly [string, string];
  /** The relations it carries, each between its own cards. */
  relations: readonly DrawnRelation[];
  /** How many of each kind, in the order the relations are listed. */
  counts: readonly { kind: DrawnRelationKind; count: number }[];
}

export interface Bundled {
  /** What is still drawn card to card: within one module. */
  relations: DrawnRelation[];
  bundles: Bundle[];
}

const bundleIdOf = (one: string, other: string) =>
  one < other ? `bundle:${one}~${other}` : `bundle:${other}~${one}`;

/**
 * The graph's relations at a detail, those across a module's border
 * gathered into bundles. Each bundle is read from the whole graph, so it
 * counts every relation it carries from any distance; its ends are what has
 * not stepped back of them at that detail.
 */
export function bundlesOf(
  graph: ExplorationGraph,
  inDetail: GraphInDetail,
): Bundled {
  const byId = byIdOf(graph.elements);
  /** The element and each frame round it, from the outside in. */
  const inwardsTo = (id: string): DrawnElement[] => {
    const way: DrawnElement[] = [];
    for (let at = byId.get(id); at !== undefined;) {
      way.unshift(at);
      at = at.parent === null ? undefined : byId.get(at.parent);
    }
    return way;
  };
  /** The module it stands in, or is: null for one standing in none. */
  const homeOf = (way: readonly DrawnElement[]) =>
    way.findLast(({ kind }) => kind === 'module')?.id ?? null;
  const crosses = (source: string, target: string) =>
    homeOf(inwardsTo(source)) !== homeOf(inwardsTo(target));

  const relations = inDetail.relations.filter(
    ({ source, target }) => !crosses(source, target),
  );

  /** Where on its way it is drawn: up to what has not stepped back of it. */
  const seenAt = (way: readonly DrawnElement[], at: number) => {
    let index = at;
    while (index > 0 && inDetail.steppedBack.has(way[index]!.id)) index -= 1;
    return index;
  };
  const gathered = new Map<
    string,
    {
      ends: [string, string];
      relations: DrawnRelation[];
    }
  >();
  for (const relation of graph.relations) {
    const from = inwardsTo(relation.source);
    const to = inwardsTo(relation.target);
    if (from.length === 0 || to.length === 0) continue;
    if (homeOf(from) === homeOf(to)) continue;
    // The first frame the two ways part at: just inside the deepest module
    // both stand in, or at the top.
    let parting = 0;
    while (from[parting]?.id === to[parting]?.id) parting += 1;
    // One end is a frame round the other: nothing to draw between.
    if (parting >= from.length || parting >= to.length) continue;
    const one = seenAt(from, parting);
    const other = seenAt(to, parting);
    // Stepped back into the module both stand in: inside it, not across.
    if (one < parting || other < parting) continue;
    const ends: [string, string] = [from[one]!.id, to[other]!.id];
    const id = bundleIdOf(...ends);
    const bundle = gathered.get(id) ?? { ends, relations: [] };
    bundle.relations.push(relation);
    gathered.set(id, bundle);
  }

  const bundles = [...gathered].map(([id, { ends, relations: carried }]) => ({
    id,
    ends,
    relations: carried,
    counts: DRAWN_RELATIONS.flatMap(({ kind }) => {
      const count = carried.filter((each) => each.kind === kind).length;
      return count === 0 ? [] : [{ kind, count }];
    }),
  }));
  return { relations, bundles };
}

/**
 * The two sides of relations drawn from left to right: each source once and
 * each target once, however many relations it has, ordered so that what is
 * joined stands level and few lines cross. Each side in turn is sorted by
 * the middle of the places of what it is joined to on the other.
 */
export function sidesOf(relations: readonly DrawnRelation[]): {
  sources: string[];
  targets: string[];
} {
  const sorted = (
    side: readonly string[],
    other: readonly string[],
    joinedTo: ReadonlyMap<string, readonly string[]>,
  ) => {
    const placeOf = new Map(other.map((id, place) => [id, place]));
    const middleOf = (id: string) => {
      const joined = joinedTo.get(id) ?? [];
      const places = joined.map((each) => placeOf.get(each) ?? 0);
      return places.reduce((sum, place) => sum + place, 0) / places.length;
    };
    const middles = new Map(side.map((id) => [id, middleOf(id)]));
    return side.toSorted((a, b) => middles.get(a)! - middles.get(b)!);
  };
  const targetsOf = new Map<string, string[]>();
  const sourcesOf = new Map<string, string[]>();
  for (const { source, target } of relations) {
    targetsOf.set(source, [...(targetsOf.get(source) ?? []), target]);
    sourcesOf.set(target, [...(sourcesOf.get(target) ?? []), source]);
  }
  let sources = [...targetsOf.keys()];
  let targets = [...sourcesOf.keys()];
  // A few rounds settle it, at the sizes a panel holds.
  for (let round = 0; round < 6; round += 1) {
    targets = sorted(targets, sources, sourcesOf);
    sources = sorted(sources, targets, targetsOf);
  }
  return { sources, targets };
}
