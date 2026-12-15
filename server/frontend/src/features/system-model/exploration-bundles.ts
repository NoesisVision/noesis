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

export interface Bundle {
  id: string;
  ends: readonly [string, string];
  relations: readonly DrawnRelation[];
  counts: readonly { kind: DrawnRelationKind; count: number }[];
}

export interface Bundled {
  relations: DrawnRelation[];
  bundles: Bundle[];
}

const bundleIdOf = (one: string, other: string) =>
  one < other ? `bundle:${one}~${other}` : `bundle:${other}~${one}`;

export function bundlesOf(
  graph: ExplorationGraph,
  inDetail: GraphInDetail,
): Bundled {
  const byId = byIdOf(graph.elements);
  const inwardsTo = (id: string): DrawnElement[] => {
    const way: DrawnElement[] = [];
    for (let at = byId.get(id); at !== undefined;) {
      way.unshift(at);
      at = at.parent === null ? undefined : byId.get(at.parent);
    }
    return way;
  };
  const homeOf = (way: readonly DrawnElement[]) =>
    way.findLast(({ kind }) => kind === 'module')?.id ?? null;
  const crosses = (source: string, target: string) =>
    homeOf(inwardsTo(source)) !== homeOf(inwardsTo(target));

  const relations = inDetail.relations.filter(
    ({ source, target }) => !crosses(source, target),
  );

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
    let parting = 0;
    while (from[parting]?.id === to[parting]?.id) parting += 1;
    if (parting >= from.length || parting >= to.length) continue;
    const one = seenAt(from, parting);
    const other = seenAt(to, parting);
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
  for (let round = 0; round < 6; round += 1) {
    targets = sorted(targets, sources, sourcesOf);
    sources = sorted(sources, targets, targetsOf);
  }
  return { sources, targets };
}
