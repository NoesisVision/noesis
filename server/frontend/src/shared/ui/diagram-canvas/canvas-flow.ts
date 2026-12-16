import type { FitViewOptions, ReactFlowProps } from '@xyflow/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { createStore } from '#/shared/store.ts';
import { FIT } from './fit.ts';

export const CANVAS_FLOW = {
  nodesConnectable: false,
  nodesFocusable: false,
  edgesFocusable: false,
  elementsSelectable: false,
  attributionPosition: 'bottom-right',
} as const satisfies Partial<ReactFlowProps>;

interface Zoomable {
  getZoom: () => number;
  zoomIn: () => Promise<boolean>;
  zoomOut: () => Promise<boolean>;
  fitView: (options?: FitViewOptions) => Promise<boolean>;
}

export function useCanvasZoom(
  flow: Zoomable | null,
  fit: FitViewOptions = FIT,
) {
  const [level] = useState(() => createStore(1));
  const readZoom = useCallback(
    (instance: Pick<Zoomable, 'getZoom'>) => level.set(instance.getZoom()),
    [level],
  );
  const onMove = useCallback(
    (_: unknown, viewport: { zoom: number }) => level.set(viewport.zoom),
    [level],
  );
  const moving = useRef<HTMLElement | null>(null);
  const onMoveStart = useCallback((event: Event | null) => {
    const target = event?.target;
    if (event?.type === 'wheel' || !(target instanceof Element)) return;
    moving.current =
      target
        .closest('.react-flow')
        ?.querySelector<HTMLElement>('.react-flow__viewport') ?? null;
    moving.current?.style.setProperty('will-change', 'transform');
  }, []);
  const onMoveEnd = useCallback(() => {
    moving.current?.style.removeProperty('will-change');
    moving.current = null;
  }, []);
  return useMemo(
    () => ({
      readZoom,
      onMove,
      onMoveStart,
      onMoveEnd,
      level,
      controls: {
        zoom: level,
        disabled: flow === null,
        onZoomOut: () => void flow?.zoomOut(),
        onZoomIn: () => void flow?.zoomIn(),
        onFit: () => void flow?.fitView(fit),
      },
    }),
    [readZoom, onMove, onMoveStart, onMoveEnd, level, flow, fit],
  );
}
