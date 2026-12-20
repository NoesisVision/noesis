import { type Edge, MarkerType } from '@xyflow/react';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { lanePathOf } from '#/shared/ui/diagram-canvas/lane-edge.tsx';
import type { LaidOutEdge } from './layout-architecture.ts';
import classes from './architecture-diagram.module.css';

export interface EdgeDrawing {
  orthogonal: boolean;
  animated: boolean;
}

const RELATION_OF = {
  drives: 'actorInvokes',
  adapts: 'invokes',
  implements: 'extends',
} as const satisfies Record<LaidOutEdge['kind'], string>;

const ARROW_OF = {
  drives: MarkerType.ArrowClosed,
  adapts: MarkerType.ArrowClosed,
  implements: MarkerType.Arrow,
} as const satisfies Record<LaidOutEdge['kind'], MarkerType>;

const tokenOf = (edge: LaidOutEdge, part = '') =>
  `var(--noesis-diagram-edge-${RELATION_OF[edge.kind]}${part})`;

export function architectureEdgeOf(
  edge: LaidOutEdge,
  {
    highlighted,
    faded,
    dimmed,
  }: { highlighted: boolean; faded: boolean; dimmed: boolean },
  { orthogonal, animated }: EdgeDrawing,
): Edge {
  const implemented = edge.kind === 'implements';
  const ends = implemented
    ? { source: edge.target, target: edge.source }
    : { source: edge.source, target: edge.target };
  const look = {
    id: edge.id,
    ...ends,
    animated,
    zIndex: highlighted ? 1 : 0,
    className: clsx(
      classes.edge,
      faded && classes.faded,
      dimmed && classes.dimmedEdge,
      highlighted && classes.highlighted,
    ),
    style: {
      '--relation-color': tokenOf(edge),
      '--relation-dash': tokenOf(edge, '-dash'),
      '--relation-gap': tokenOf(edge, '-gap'),
      '--relation-dash-time': tokenOf(edge, '-time'),
    } as CSSProperties,
    markerEnd: {
      type: ARROW_OF[edge.kind],
      width: 16,
      height: 16,
      color: highlighted ? 'var(--noesis-diagram-highlight)' : tokenOf(edge),
    },
  };
  const { lane } = edge;
  return lane === undefined
    ? { ...look, type: 'floating', data: { orthogonal } }
    : {
        ...look,
        type: 'lane',
        data: { path: lanePathOf(lane.from, lane.to, lane.x, orthogonal) },
      };
}
