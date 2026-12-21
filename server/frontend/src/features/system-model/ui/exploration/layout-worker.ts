import type { ExplorationGraph } from '../../system-model-exploration.ts';
import { layoutByLines, OFF_THREAD } from './layout-by-lines.ts';
import type { PlacedElement } from './layout-exploration.ts';

export type LayoutAsked = ExplorationGraph;

export type LayoutTold =
  | { spent: number }
  | { placed: PlacedElement[] }
  | { failure: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<LayoutAsked>) => void) | null;
  postMessage: (message: LayoutTold) => void;
};

scope.onmessage = ({ data: graph }) => {
  try {
    const placed = layoutByLines(graph, null, OFF_THREAD, (spent) =>
      scope.postMessage({ spent }),
    ).elements;
    scope.postMessage({ placed });
  } catch (error) {
    scope.postMessage({
      failure: error instanceof Error ? error.message : String(error),
    });
  }
};
