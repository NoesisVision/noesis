import { MarkerType } from '@xyflow/react';
import { recordOf } from '#/shared/collections.ts';
import {
  DRAWN_RELATIONS,
  type DrawnRelationKind,
} from '../../system-model-exploration.ts';

const tokenOf = (kind: DrawnRelationKind, part = '') =>
  `var(--noesis-diagram-edge-${kind}${part})`;

const themedOf = (kind: DrawnRelationKind, part = '') =>
  `var(--edge-${kind}, ${tokenOf(kind, part)})`;

const forEachKind = <T>(valueOf: (kind: DrawnRelationKind) => T) =>
  recordOf(
    DRAWN_RELATIONS.map(({ kind }) => kind),
    valueOf,
  );

export const EDGE_COLOR = forEachKind((kind) => themedOf(kind));

export const EDGE_WORD = forEachKind((kind) => themedOf(kind, '-word'));

export const edgeDashOf = (kind: DrawnRelationKind) => ({
  dash: tokenOf(kind, '-dash'),
  gap: tokenOf(kind, '-gap'),
  time: tokenOf(kind, '-time'),
});

export const EDGE_ARROW = {
  state: MarkerType.Arrow,
  input: MarkerType.Arrow,
  output: MarkerType.Arrow,
  extends: MarkerType.Arrow,
  invokes: MarkerType.ArrowClosed,
  actorInvokes: MarkerType.ArrowClosed,
  ships: MarkerType.Arrow,
  provides: MarkerType.Arrow,
  places: MarkerType.Arrow,
  runs: MarkerType.Arrow,
  dependsOn: MarkerType.Arrow,
} as const satisfies Record<DrawnRelationKind, MarkerType>;
