import {
  type ElementChoice,
  type ExploredElement,
  RELATIONS,
  type RelationKind,
  type SlotsHidden,
} from '../../system-model-exploration.ts';
import type { ExplorationNode } from './exploration-node.ts';
import { nodeOf } from './exploration-nodes.ts';

export interface DiagramStep {
  choice: ElementChoice;
  relations: ReadonlySet<RelationKind>;
  slotsHidden: SlotsHidden;
  nodes: ExplorationNode[];
}

interface EdgeLook {
  orthogonal: boolean;
  animated: boolean;
}

export interface DiagramSteps {
  list: DiagramStep[];
  at: number;
  edges?: EdgeLook;
}

const VERSION = 5;
const PREFIX = 'noesis.systemModel.exploration.steps.';
const keyOf = (diagramId: string) => `${PREFIX}${diagramId}`;
const DIAGRAMS_KEPT = 5;

const SLICE = '#';
export const sliceDiagramId = (modelId: string, sliceId: string) =>
  `${modelId}${SLICE}${sliceId}`;
const familyOf = (key: string) => key.split(SLICE, 1)[0]!;

function keptDiagrams(): { key: string; savedAt: number }[] {
  const kept: { key: string; savedAt: number }[] = [];
  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index);
    if (key === null || !key.startsWith(PREFIX)) continue;
    let savedAt = 0;
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(key)!);
      const at =
        typeof parsed === 'object' && parsed !== null
          ? field(parsed, 'savedAt')
          : null;
      if (isNumber(at)) savedAt = at;
    } catch {}
    kept.push({ key, savedAt });
  }
  return kept;
}

function forgetOthers(diagramId: string, all: boolean): void {
  const own = familyOf(keyOf(diagramId));
  const others = keptDiagrams()
    .filter(({ key }) => familyOf(key) !== own)
    .sort((a, b) => b.savedAt - a.savedAt);
  const families = [...new Set(others.map(({ key }) => familyOf(key)))];
  const going = new Set(families.slice(all ? 0 : DIAGRAMS_KEPT - 1));
  for (const { key } of others)
    if (going.has(familyOf(key))) window.localStorage.removeItem(key);
}

function forgetStepsBeside(diagramId: string): void {
  const own = keyOf(diagramId);
  for (const { key } of keptDiagrams()) {
    if (key === own || familyOf(key) !== familyOf(own)) continue;
    const beside = key.slice(PREFIX.length);
    const stored = readStored(beside);
    const standing = stored?.list[stored.at];
    if (stored === null || standing === undefined || stored.list.length === 1)
      continue;
    window.localStorage.setItem(
      key,
      JSON.stringify({
        v: VERSION,
        savedAt: Date.now(),
        at: 0,
        list: [standing],
        edges: stored.edges,
      }),
    );
  }
}

interface StoredNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  holds: boolean;
  parent: string | null;
}

interface StoredStep {
  added: string[];
  removed: string[];
  bySlot: string[];
  relations: string[];
  hiddenState?: string[];
  hiddenSignature?: string[];
  nodes: StoredNode[];
}

const storedNodeOf = ({
  id,
  position,
  width,
  height,
  data: { placed },
}: ExplorationNode): StoredNode => ({
  id,
  x: position.x,
  y: position.y,
  width: width ?? placed.width,
  height: height ?? placed.height,
  holds: placed.holds,
  parent: placed.element.parent,
});

const storedOf = ({
  choice,
  relations,
  slotsHidden,
  nodes,
}: DiagramStep): StoredStep => ({
  added: [...choice.picks.added],
  removed: [...choice.picks.removed],
  bySlot: [...(choice.picks.bySlot ?? [])],
  relations: [...relations],
  hiddenState: [...slotsHidden.state],
  hiddenSignature: [...slotsHidden.signature],
  nodes: nodes.map(storedNodeOf),
});

export function rememberSteps(diagramId: string, steps: DiagramSteps): void {
  let { list, at } = steps;
  let room = false;
  while (list.length > 0) {
    try {
      window.localStorage.setItem(
        keyOf(diagramId),
        JSON.stringify({
          v: VERSION,
          savedAt: Date.now(),
          at,
          list: list.map(storedOf),
          edges: steps.edges,
        }),
      );
      forgetOthers(diagramId, false);
      return;
    } catch {
      if (!room) {
        room = true;
        try {
          forgetOthers(diagramId, true);
          forgetStepsBeside(diagramId);
        } catch {
          return;
        }
        continue;
      }
      const drop = Math.max(1, Math.floor(list.length / 2));
      list = list.slice(drop);
      at = Math.max(0, at - drop);
    }
  }
}

export function recallSteps(
  diagramId: string,
  elements: ReadonlyMap<string, ExploredElement>,
): DiagramSteps | null {
  const stored = readStored(diagramId);
  if (stored === null) return null;
  if (stored.list.some(({ relations }) => !relations.includes('contains')))
    return null;
  return {
    at: stored.at,
    edges: stored.edges,
    list: stored.list.map((step) => ({
      choice: {
        shown: new Set(),
        picks: {
          added: new Set(step.added),
          removed: new Set(step.removed),
          bySlot: new Set(step.bySlot),
        },
      },
      relations: new Set(step.relations.filter(isRelation)),
      slotsHidden: {
        state: new Set(step.hiddenState),
        signature: new Set(step.hiddenSignature),
      },
      nodes: step.nodes.flatMap(({ id, parent, ...placed }) => {
        const element = elements.get(id);
        return element === undefined
          ? []
          : [nodeOf({ ...placed, element: { ...element, parent } })];
      }),
    })),
  };
}

const isNames = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((each) => typeof each === 'string');

const isRelation = (value: string): value is RelationKind =>
  RELATIONS.some(({ kind }) => kind === value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const field = (value: object, name: string): unknown =>
  Reflect.get(value, name);

function isNode(value: unknown): value is StoredNode {
  if (typeof value !== 'object' || value === null) return false;
  const parent = field(value, 'parent');
  return (
    typeof field(value, 'id') === 'string' &&
    ['x', 'y', 'width', 'height'].every((each) =>
      isNumber(field(value, each)),
    ) &&
    typeof field(value, 'holds') === 'boolean' &&
    (parent === null || typeof parent === 'string')
  );
}

function isEdgeLook(value: unknown): value is EdgeLook {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof field(value, 'orthogonal') === 'boolean' &&
    typeof field(value, 'animated') === 'boolean'
  );
}

function isStep(value: unknown): value is StoredStep {
  if (typeof value !== 'object' || value === null) return false;
  const relations = field(value, 'relations');
  const nodes = field(value, 'nodes');
  const namesOrNone = (name: string) => {
    const names = field(value, name);
    return names === undefined || isNames(names);
  };
  return (
    isNames(field(value, 'added')) &&
    isNames(field(value, 'removed')) &&
    isNames(field(value, 'bySlot')) &&
    namesOrNone('hiddenState') &&
    namesOrNone('hiddenSignature') &&
    isNames(relations) &&
    Array.isArray(nodes) &&
    nodes.every(isNode)
  );
}

function readStored(
  diagramId: string,
): { at: number; list: StoredStep[]; edges?: EdgeLook } | null {
  try {
    const stored = window.localStorage.getItem(keyOf(diagramId));
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const at = field(parsed, 'at');
    const list = field(parsed, 'list');
    if (field(parsed, 'v') !== VERSION || !isNumber(at)) return null;
    if (!Array.isArray(list) || !list.every(isStep) || list.length === 0)
      return null;
    const edges = field(parsed, 'edges');
    return {
      at: Math.min(Math.max(0, at), list.length - 1),
      list,
      edges: isEdgeLook(edges) ? edges : undefined,
    };
  } catch {
    return null;
  }
}
