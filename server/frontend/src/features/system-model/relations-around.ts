import {
  DRAWN_KINDS,
  type DrawnRelationKind,
  type Exploration,
  type ExploredElement,
  groupOf,
} from './system-model-exploration.ts';

interface AroundElement {
  element: ExploredElement;
  column: -1 | 0 | 1;
}

export interface AroundRelation {
  id: string;
  kind: DrawnRelationKind;
  from: string;
  to: string;
  both: boolean;
}

export interface RelationsAround {
  elements: AroundElement[];
  relations: AroundRelation[];
  reached: ExploredElement[];
}

const FIRST_RELATION: DrawnRelationKind = 'invokes';

const CALLS: ReadonlySet<DrawnRelationKind> = new Set([
  'invokes',
  'actorInvokes',
]);

export const NO_BEHAVIORS: ReadonlySet<string> = new Set();

export function callingBehaviorsOf(
  exploration: Exploration,
  id: string,
): ReadonlySet<string> {
  const behaviors = new Set(
    exploration.elements
      .filter(({ kind, container }) => kind === 'behavior' && container === id)
      .map((behavior) => behavior.id),
  );
  const calling = [...CALLS].some((kind) =>
    exploration.edges[kind].some(
      ([from, to]) => behaviors.has(from) || behaviors.has(to),
    ),
  );
  return calling ? behaviors : NO_BEHAVIORS;
}

function pairsOf(
  exploration: Exploration,
  id: string,
  kind: DrawnRelationKind,
  behaviors: ReadonlySet<string>,
): [from: string, to: string][] {
  const lifted = (end: string) =>
    CALLS.has(kind) && behaviors.has(end) ? id : end;
  return exploration.edges[kind].flatMap(([edgeFrom, edgeTo]) => {
    const from = lifted(edgeFrom);
    const to = lifted(edgeTo);
    return from !== to && (from === id || to === id) ? [[from, to]] : [];
  });
}

export function relationKindsOf(
  exploration: Exploration,
  id: string,
  behaviors: ReadonlySet<string> = NO_BEHAVIORS,
): DrawnRelationKind[] {
  return DRAWN_KINDS.filter(
    (kind) => pairsOf(exploration, id, kind, behaviors).length > 0,
  );
}

export const firstRelationOf = (
  kinds: readonly DrawnRelationKind[],
): DrawnRelationKind | null =>
  kinds.includes(FIRST_RELATION) ? FIRST_RELATION : (kinds[0] ?? null);

export function relationsAround(
  exploration: Exploration,
  elements: ReadonlyMap<string, ExploredElement>,
  id: string,
  kind: DrawnRelationKind,
  hidden: ReadonlySet<string>,
  behaviors: ReadonlySet<string> = NO_BEHAVIORS,
): RelationsAround {
  const columns = new Map<string, -1 | 0 | 1>([[id, 0]]);
  const relations = new Map<string, AroundRelation>();
  const reached = new Map<string, ExploredElement>();
  for (const [from, to] of pairsOf(exploration, id, kind, behaviors)) {
    if (relations.has(`${kind}:${from}->${to}`)) continue;
    const other = from === id ? to : from;
    const element = elements.get(other);
    if (element === undefined) continue;
    reached.set(other, element);
    if (hidden.has(groupOf(element))) continue;
    const back = relations.get(`${kind}:${to}->${from}`);
    if (back !== undefined) {
      back.both = true;
      continue;
    }
    if (!columns.has(other)) columns.set(other, from === id ? 1 : -1);
    const relation = {
      id: `${kind}:${from}->${to}`,
      kind,
      from,
      to,
      both: false,
    };
    relations.set(relation.id, relation);
  }
  return {
    elements: [...columns].flatMap(([at, column]) => {
      const element = elements.get(at);
      return element === undefined ? [] : [{ element, column }];
    }),
    relations: [...relations.values()],
    reached: [...reached.values()],
  };
}
