import type { ReactFlowInstance, Rect } from '@xyflow/react';

export const DOCK_ROOM = 420;

const CENTRE_MS = 400;

interface Canvas {
  getNode: (id: string) => { hidden?: boolean } | undefined;
  getNodesBounds: (ids: string[]) => Rect;
  getZoom: () => number;
  setCenter: ReactFlowInstance['setCenter'];
}

export function centreOn(flow: Canvas, ids: readonly string[]): void {
  const card = ids.find((id) => {
    const node = flow.getNode(id);
    return node !== undefined && node.hidden !== true;
  });
  if (card === undefined) return;
  const bounds = flow.getNodesBounds([card]);
  const zoom = flow.getZoom();
  void flow.setCenter(
    bounds.x + bounds.width / 2 + DOCK_ROOM / 2 / zoom,
    bounds.y + bounds.height / 2,
    { zoom, duration: CENTRE_MS },
  );
}
