import { useReactFlow, useStoreApi } from '@xyflow/react';
import { type MouseEvent, type PointerEvent } from 'react';

export const CLICK_SLOP = 4;

export function useViewingFromFrame(
  onClick: (adding: boolean) => void,
  onInto: () => boolean,
) {
  const { getViewport, setViewport } = useReactFlow();
  const store = useStoreApi();
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || event.target !== event.currentTarget) return;
    const room = event.currentTarget;
    const from = { x: event.clientX, y: event.clientY, view: getViewport() };
    const boxing = event.shiftKey;
    room.setPointerCapture(event.pointerId);
    if (!boxing) room.dataset.panning = '';
    const move = (to: globalThis.PointerEvent) =>
      void setViewport({
        ...from.view,
        x: from.view.x + to.clientX - from.x,
        y: from.view.y + to.clientY - from.y,
      });
    const end = (to: globalThis.PointerEvent) => {
      if (
        to.type === 'pointerup' &&
        Math.hypot(to.clientX - from.x, to.clientY - from.y) < CLICK_SLOP
      )
        onClick(to.ctrlKey || to.metaKey);
      delete room.dataset.panning;
      room.removeEventListener('pointermove', move);
      room.removeEventListener('pointerup', end);
      room.removeEventListener('pointercancel', end);
    };
    if (!boxing) room.addEventListener('pointermove', move);
    room.addEventListener('pointerup', end);
    room.addEventListener('pointercancel', end);
  };
  const onDoubleClick = (event: MouseEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (onInto()) return;
    const canvas = event.currentTarget.closest('.react-flow');
    if (canvas === null) return;
    const box = canvas.getBoundingClientRect();
    const at = { x: event.clientX - box.left, y: event.clientY - box.top };
    const view = getViewport();
    const zoom = Math.min(store.getState().maxZoom, view.zoom * 2);
    const by = zoom / view.zoom;
    void setViewport(
      { x: at.x - (at.x - view.x) * by, y: at.y - (at.y - view.y) * by, zoom },
      { duration: 250 },
    );
  };
  return { onPointerDown, onDoubleClick };
}
