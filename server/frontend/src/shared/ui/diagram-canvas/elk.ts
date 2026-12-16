import type { ElkNode } from 'elkjs/lib/elk.bundled.js';

type Elk = { layout: (graph: ElkNode) => Promise<ElkNode> };

let elk: Promise<Elk> | null = null;

export const elkOf = (): Promise<Elk> =>
  (elk ??= import('elkjs/lib/elk.bundled.js').then(
    ({ default: ELK }) => new ELK(),
  ));
