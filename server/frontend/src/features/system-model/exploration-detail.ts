import { byIdOf } from '#/shared/collections.ts';
import type {
  DrawnElement,
  DrawnRelation,
  ExplorationGraph,
} from './exploration-graph.ts';
import { drawnIdOf } from './exploration-relations.ts';

export type Detail = 'all' | 'blocks' | 'modules';

const BLOCKS_BELOW = 0.5;
export const MODULES_BELOW = 0.25;

export const detailAt = (zoom: number): Detail => {
  if (zoom < MODULES_BELOW) return 'modules';
  return zoom < BLOCKS_BELOW ? 'blocks' : 'all';
};

const FARTHEST_BELOW = 0.15;

export const isFarthest = (zoom: number) => zoom < FARTHEST_BELOW;

export interface GraphInDetail {
  steppedBack: ReadonlySet<string>;
  hollow: ReadonlySet<string>;
  relations: DrawnRelation[];
}

const NONE: ReadonlySet<string> = new Set();

export const stepsBackFirst = ({ kind, parent }: DrawnElement) =>
  kind === 'behavior' && parent !== null;

export function graphInDetail(
  graph: ExplorationGraph,
  detail: Detail,
): GraphInDetail {
  if (detail === 'all')
    return { steppedBack: NONE, hollow: NONE, relations: graph.relations };
  const byId = byIdOf(graph.elements);
  const outwardsFrom = (id: string): DrawnElement[] => {
    const way: DrawnElement[] = [];
    for (let at = byId.get(id); at !== undefined;) {
      way.push(at);
      at = at.parent === null ? undefined : byId.get(at.parent);
    }
    return way;
  };

  const steppedBack = new Set<string>();
  for (const element of graph.elements) {
    const [, ...round] = outwardsFrom(element.id);
    const inModule = round.some(({ kind }) => kind === 'module');
    if (
      stepsBackFirst(element) ||
      (detail === 'modules' && element.kind !== 'module' && inModule)
    )
      steppedBack.add(element.id);
  }

  const holding = new Set<string>();
  const holdingSeen = new Set<string>();
  for (const { id, parent } of graph.elements) {
    if (parent === null) continue;
    holding.add(parent);
    if (!steppedBack.has(id)) holdingSeen.add(parent);
  }
  const hollow = new Set([...holding].filter((id) => !holdingSeen.has(id)));

  const endOf = (id: string): string | undefined =>
    outwardsFrom(id).find((each) => !steppedBack.has(each.id))?.id;
  const inside = (id: string, around: string) =>
    outwardsFrom(id).some((each) => each.id === around);

  const relations = new Map<string, DrawnRelation>();
  for (const { kind, source, target } of graph.relations) {
    const from = endOf(source);
    const to = endOf(target);
    if (from === undefined || to === undefined) continue;
    if (inside(from, to) || inside(to, from)) continue;
    const id = drawnIdOf(kind, from, to);
    if (!relations.has(id))
      relations.set(id, { id, kind, source: from, target: to });
  }
  return { steppedBack, hollow, relations: [...relations.values()] };
}

type FarDetail = Exclude<Detail, 'all'>;

export interface SteppingBack {
  steppedBackFrom: ReadonlyMap<string, FarDetail>;
  hollowFrom: ReadonlyMap<string, FarDetail>;
}

export function steppingBackOf(graph: ExplorationGraph): SteppingBack {
  const blocks = graphInDetail(graph, 'blocks');
  const modules = graphInDetail(graph, 'modules');
  const from = (pick: (each: GraphInDetail) => ReadonlySet<string>) =>
    new Map<string, FarDetail>([
      ...[...pick(modules)].map((id) => [id, 'modules'] as const),
      ...[...pick(blocks)].map((id) => [id, 'blocks'] as const),
    ]);
  return {
    steppedBackFrom: from(({ steppedBack }) => steppedBack),
    hollowFrom: from(({ hollow }) => hollow),
  };
}
