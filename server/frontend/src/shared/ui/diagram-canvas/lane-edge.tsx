import {
  BaseEdge,
  type Edge,
  type EdgeProps,
  getBezierPath,
  getSmoothStepPath,
  Position,
} from '@xyflow/react';
import type { Point } from './geometry.ts';

export type LaneEdge = Edge<{ path: string }, 'lane'>;

export function lanePathOf(
  from: Point,
  to: Point,
  laneX: number,
  orthogonal: boolean,
): string {
  const ends = {
    sourceX: from.x,
    sourceY: from.y,
    sourcePosition: from.x <= to.x ? Position.Right : Position.Left,
    targetX: to.x,
    targetY: to.y,
    targetPosition: from.x <= to.x ? Position.Left : Position.Right,
  };
  const [path] = orthogonal
    ? getSmoothStepPath({ ...ends, centerX: laneX, borderRadius: 6, offset: 0 })
    : getBezierPath(ends);
  return path;
}

export function LaneEdgeView({
  id,
  data,
  markerEnd,
  markerStart,
  style,
}: EdgeProps<LaneEdge>) {
  if (data === undefined) return null;
  return (
    <BaseEdge
      id={id}
      path={data.path}
      markerEnd={markerEnd}
      markerStart={markerStart}
      style={style}
    />
  );
}
