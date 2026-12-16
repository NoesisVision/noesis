import { encloses, type Rect } from '#/shared/ui/diagram-canvas/geometry.ts';
import type { ExplorationGraph } from '../../system-model-exploration.ts';
import {
  type CanvasPoint,
  type CanvasRect,
  centreOf,
  overlaps,
  refusing,
  workspaceOf,
} from './canvas-workspace.ts';
import { type PlacedElement, SPACING } from './layout-exploration.ts';

export function refusingFrames(
  previous: readonly PlacedElement[],
  graph: ExplorationGraph,
  id: string,
): CanvasRect[] {
  return refusing(workspaceOf(previous, graph), graph, id);
}

export const landsIn = (frames: readonly CanvasRect[], rect: CanvasRect) =>
  frames.some((frame) => encloses(frame, centreOf(rect)));

export interface CardMove {
  id: string;
  to: CanvasPoint;
}

export function movedAllTo(
  previous: readonly PlacedElement[],
  graph: ExplorationGraph,
  moves: readonly CardMove[],
): PlacedElement[] | null {
  const workspace = workspaceOf(previous, graph);
  const { rects, byId, move, refit, shove, settle, placed } = workspace;
  if (!settle()) return null;
  const moved = moves.map(({ id }) => id);
  for (const { id, to } of moves) {
    const from = rects.get(id);
    if (from === undefined) return null;
    const frames = refusing(workspace, graph, id, moved);
    const dropped = { ...from, ...to };
    const into = frames
      .filter((frame) => encloses(frame, centreOf(dropped)))
      .sort((a, b) => b.width * b.height - a.width * a.height)[0];
    let at: Rect = dropped;
    if (into !== undefined) {
      const sides = [
        { ...dropped, x: into.x - SPACING - dropped.width },
        { ...dropped, x: into.x + into.width + SPACING },
        { ...dropped, y: into.y - SPACING - dropped.height },
        { ...dropped, y: into.y + into.height + SPACING },
      ];
      const distance = (rect: Rect) =>
        Math.hypot(rect.x - dropped.x, rect.y - dropped.y);
      const byNearness = sides.sort((a, b) => distance(a) - distance(b));
      const free = byNearness.find((side) =>
        frames.every((frame) => !overlaps(side, frame)),
      );
      at = free ?? byNearness[0]!;
    }
    move(id, at.x - from.x, at.y - from.y);
  }
  const kept = new Set(moved);
  if (!moved.every((id) => shove(id, kept))) return null;
  const parents = new Set(moved.map((id) => byId.get(id)?.parent ?? null));
  return [...parents].every((parent) => refit(parent)) ? placed() : null;
}

export const movedTo = (
  previous: readonly PlacedElement[],
  graph: ExplorationGraph,
  id: string,
  to: CanvasPoint,
): PlacedElement[] | null => movedAllTo(previous, graph, [{ id, to }]);
