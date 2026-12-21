import { type FSWatcher, mkdirSync, watch } from 'node:fs';
import type {
  GraphChangeListener,
  GraphChanges,
  GraphPart,
} from '#backend/app/graph-changes';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

const SETTLE_MS = 150;

const PARTS: readonly GraphPart[] = ['changes', 'system-models'];

export class GraphWatcher implements GraphChanges {
  private readonly graphDir: string;
  private readonly listeners = new Set<GraphChangeListener>();
  private readonly pending = new Map<
    GraphPart,
    ReturnType<typeof setTimeout>
  >();
  private watcher: FSWatcher | null = null;

  constructor(noesis: NoesisDir) {
    this.graphDir = noesis.resolve('graph');
  }

  follow(listener: GraphChangeListener): () => void {
    this.listeners.add(listener);
    this.watcher ??= this.watch();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.close();
    };
  }

  private watch(): FSWatcher {
    mkdirSync(this.graphDir, { recursive: true });
    return watch(this.graphDir, { recursive: true }, (_event, file) => {
      const part = partOf(file);
      if (part !== null) this.settle(part);
    });
  }

  private settle(part: GraphPart): void {
    clearTimeout(this.pending.get(part));
    this.pending.set(
      part,
      setTimeout(() => {
        this.pending.delete(part);
        for (const listener of this.listeners) listener(part);
      }, SETTLE_MS),
    );
  }

  private close(): void {
    this.watcher?.close();
    this.watcher = null;
    for (const timer of this.pending.values()) clearTimeout(timer);
    this.pending.clear();
  }
}

function partOf(file: string | Buffer | null): GraphPart | null {
  if (file === null) return null;
  const first = String(file).split(/[\\/]/)[0];
  return PARTS.find((part) => part === first) ?? null;
}
