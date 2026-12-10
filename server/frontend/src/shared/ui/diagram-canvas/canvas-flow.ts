import type { FitViewOptions, ReactFlowProps } from '@xyflow/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { createStore } from '#/shared/store.ts';
import { FIT } from './fit.ts';

/*
 * What every diagram's React Flow is given alike, and its zoom: a canvas
 * reads its cards and lines, it does not connect, focus or select them the
 * way React Flow would — the canvas's own selection does that.
 */

/** The props every diagram's `ReactFlow` takes: nothing to connect, focus or select. */
export const CANVAS_FLOW = {
  nodesConnectable: false,
  nodesFocusable: false,
  edgesFocusable: false,
  elementsSelectable: false,
  attributionPosition: 'bottom-right',
} as const satisfies Partial<ReactFlowProps>;

/** What a canvas's zoom is read from and driven through. */
interface Zoomable {
  getZoom: () => number;
  zoomIn: () => Promise<boolean>;
  zoomOut: () => Promise<boolean>;
  fitView: (options?: FitViewOptions) => Promise<boolean>;
}

/**
 * A canvas's zoom: the scale it is at, read when React Flow starts and as
 * the reader moves, and the props its `ZoomControls` take. `flow` is the
 * canvas's instance, null until it starts.
 *
 * The scale is held in a store, not in the canvas's state: it changes with
 * every turn of the wheel, and only what shows it — the controls' number,
 * or a canvas that draws differently past some scale (`useStoreValue`) —
 * is drawn again for it, never the canvas round them.
 */
export function useCanvasZoom(
  flow: Zoomable | null,
  fit: FitViewOptions = FIT,
) {
  const [level] = useState(() => createStore(1));
  /** Call from `onInit`, with the instance. */
  const readZoom = useCallback(
    (instance: Pick<Zoomable, 'getZoom'>) => level.set(instance.getZoom()),
    [level],
  );
  const onMove = useCallback(
    (_: unknown, viewport: { zoom: number }) => level.set(viewport.zoom),
    [level],
  );
  /*
   * While the reader drags the canvas, what it draws is a layer of its own
   * on the GPU, slid and scaled as it is rather than painted anew on every
   * frame: from far off, where thousands of cards and lines are in sight,
   * painting them is what each frame of a move spent. Once it stops the
   * layer goes, and the canvas is painted sharp at the scale it came to.
   * Set on the one element, never through a class round the canvas, which
   * would have every card inside styled anew. Not while the wheel turns:
   * the zoom then crosses into other details, and the whole layer would be
   * painted anew at each, slower than the page alone. Nor a move with no
   * event, the canvas fitting or centring itself.
   */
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
  // The same object while nothing it holds changes, so a view that memoises
  // what it draws round the canvas is not drawn again on every move.
  return useMemo(
    () => ({
      readZoom,
      onMove,
      onMoveStart,
      onMoveEnd,
      /** The scale the canvas is at, to read a part of. */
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
