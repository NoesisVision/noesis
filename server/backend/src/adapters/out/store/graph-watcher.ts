import { type FSWatcher, mkdirSync, watch } from 'node:fs';
import type {
  GraphChangeListener,
  GraphChanges,
  GraphPart,
} from '#backend/app/graph-changes';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { PROBLEMS_AND_DECISIONS_FILE } from './problems-and-decisions.repository';

const SETTLE_MS = 150;

const PARTS: readonly GraphPart[] = ['changes', 'system-models'];

const VIEWS_FILE = /^(?:views\.json|design-doc-views[\\/].+\.json)$/;

export class GraphWatcher implements GraphChanges {
  private readonly graphDir: string;
  private readonly localDir: string;
  private readonly listeners = new Set<GraphChangeListener>();
  private readonly pending = new Map<
    GraphPart,
    ReturnType<typeof setTimeout>
  >();
  private watchers: FSWatcher[] | null = null;

  constructor(noesis: NoesisDir) {
    this.graphDir = noesis.resolve('graph');
    this.localDir = noesis.resolve('local');
  }

  follow(listener: GraphChangeListener): () => void {
    this.listeners.add(listener);
    this.watchers ??= [this.watchGraph(), this.watchLocal()];
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.close();
    };
  }

  private watchGraph(): FSWatcher {
    mkdirSync(this.graphDir, { recursive: true });
    return watch(this.graphDir, { recursive: true }, (_event, file) => {
      const part = partOf(file);
      if (part !== null) this.settle(part);
    });
  }

  private watchLocal(): FSWatcher {
    mkdirSync(this.localDir, { recursive: true });
    return watch(this.localDir, { recursive: true }, (_event, file) => {
      if (file !== null && VIEWS_FILE.test(String(file))) this.settle('views');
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
    for (const watcher of this.watchers ?? []) watcher.close();
    this.watchers = null;
    for (const timer of this.pending.values()) clearTimeout(timer);
    this.pending.clear();
  }
}

function partOf(file: string | Buffer | null): GraphPart | null {
  if (file === null) return null;
  const first = String(file).split(/[\\/]/)[0];
  if (first === PROBLEMS_AND_DECISIONS_FILE) return 'system-models';
  return PARTS.find((part) => part === first) ?? null;
}
