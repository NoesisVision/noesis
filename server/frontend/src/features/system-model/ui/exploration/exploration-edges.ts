import { type CSSProperties } from 'react';
import '@xyflow/react/dist/base.css';
import { type FloatingEdge } from '#/shared/ui/diagram-canvas/floating-edge.tsx';
import {
  type Bundle,
  type DrawnRelation,
  RELATION_WORD,
} from '../../system-model-exploration.ts';
import { type BundleEdge } from './bundle-edge.tsx';
import {
  EDGE_ARROW,
  EDGE_COLOR,
  EDGE_WORD,
  edgeDashOf,
} from './relation-colors.ts';
import classes from './exploration.module.css';

const ARROW = {
  width: 16,
  height: 16,
};

export function edgeOf(
  relation: DrawnRelation,
  {
    orthogonal,
    animated,
    highlight,
    zIndex,
    worded,
  }: Pick<Required<FloatingEdge>['data'], 'orthogonal'> & {
    animated: boolean;
    worded: boolean;
    highlight: 'highlighted' | 'faded' | undefined;
    zIndex: number;
  },
): FloatingEdge {
  return {
    id: relation.id,
    type: 'relation',
    source: relation.source,
    target: relation.target,
    data: { orthogonal },
    animated,
    label: worded ? RELATION_WORD[relation.kind] : undefined,
    className:
      highlight === undefined
        ? classes.edge
        : `${classes.edge} ${classes[highlight]}`,
    style: {
      '--relation-color': EDGE_COLOR[relation.kind],
      '--relation-dash': edgeDashOf(relation.kind).dash,
      '--relation-gap': edgeDashOf(relation.kind).gap,
      '--relation-dash-time': edgeDashOf(relation.kind).time,
    } as CSSProperties,
    labelStyle: {
      '--relation-color': EDGE_WORD[relation.kind],
    } as CSSProperties,
    zIndex,
    labelBgPadding: [7, 3],
    labelBgBorderRadius: 8,
    markerEnd: {
      ...ARROW,
      type: EDGE_ARROW[relation.kind],
      color:
        highlight === 'highlighted'
          ? 'var(--edge-highlight, var(--noesis-diagram-highlight))'
          : EDGE_COLOR[relation.kind],
    },
  };
}

export function bundleEdgeOf(
  bundle: Bundle,
  {
    highlight,
    zIndex,
    name,
    onSelect,
  }: {
    highlight: 'highlighted' | 'faded' | undefined;
    zIndex: number;
    name: string;
    onSelect: () => void;
  },
): BundleEdge {
  return {
    id: bundle.id,
    type: 'bundle',
    source: bundle.ends[0],
    target: bundle.ends[1],
    data: { counts: bundle.counts, name, highlight, onSelect },
    className:
      highlight === undefined
        ? classes.bundle
        : `${classes.bundle} ${classes[highlight]}`,
    zIndex,
  };
}

export function edgeHeightOver(
  relation: Pick<DrawnRelation, 'source' | 'target'>,
  depthOf: ReadonlyMap<string, number>,
  deepest: number,
): number {
  const ends = Math.max(
    depthOf.get(relation.source) ?? 0,
    depthOf.get(relation.target) ?? 0,
  );
  return deepest + 1 - ends;
}

export function depthsOf(
  elements: readonly { id: string; parent: string | null }[],
): ReadonlyMap<string, number> {
  const parentOf = new Map(elements.map(({ id, parent }) => [id, parent]));
  const depths = new Map<string, number>();
  const depth = (id: string): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    const parent = parentOf.get(id) ?? null;
    const found = parent === null ? 0 : depth(parent) + 1;
    depths.set(id, found);
    return found;
  };
  for (const { id } of elements) depth(id);
  return depths;
}
