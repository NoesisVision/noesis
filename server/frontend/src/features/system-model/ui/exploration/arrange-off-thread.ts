import type { ExplorationGraph } from '../../system-model-exploration.ts';
import { layoutByLines, OFF_THREAD } from './layout-by-lines.ts';
import type { PlacedElement } from './layout-exploration.ts';
import type { LayoutTold } from './layout-worker.ts';

export interface Arranging {
  placed: Promise<PlacedElement[]>;
  cancel: () => void;
}

let worker: Worker | null = null;

const workerOf = () =>
  (worker ??= new Worker(new URL('./layout-worker.ts', import.meta.url), {
    type: 'module',
  }));

const asDrawn = (
  graph: ExplorationGraph,
  placed: readonly PlacedElement[],
): PlacedElement[] => {
  const byId = new Map(graph.elements.map((element) => [element.id, element]));
  return placed.map((each) => ({
    ...each,
    element: byId.get(each.element.id) ?? each.element,
  }));
};

export function arrangeOffThread(
  graph: ExplorationGraph,
  onSpent: (share: number) => void,
): Arranging {
  if (typeof Worker === 'undefined') {
    const placed = layoutByLines(graph, null, OFF_THREAD).elements;
    return { placed: Promise.resolve(placed), cancel: () => {} };
  }
  const working = workerOf();
  let settle: ((told: LayoutTold) => void) | null = null;
  const placed = new Promise<PlacedElement[]>((resolve, reject) => {
    settle = (told) => {
      if ('spent' in told) return onSpent(told.spent);
      settle = null;
      working.onmessage = null;
      working.onerror = null;
      if ('placed' in told) resolve(asDrawn(graph, told.placed));
      else reject(new Error(told.failure));
    };
  });
  working.onmessage = ({ data }: MessageEvent<LayoutTold>) => settle?.(data);
  working.onerror = (event) => {
    event.preventDefault();
    worker?.terminate();
    worker = null;
    settle?.({ failure: event.message || 'The layout failed.' });
  };
  working.postMessage(graph);
  return {
    placed,
    cancel: () => {
      if (settle === null) return;
      settle = null;
      if (worker !== working) return;
      working.terminate();
      worker = null;
    },
  };
}
