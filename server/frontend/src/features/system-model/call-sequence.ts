import type { Pair } from './exploration-relations.ts';
import type { ExploredElement } from './exploration.model.ts';

/*
 * The whole run of calls a behavior takes part in, as a sequence diagram
 * has it: from each entry point that reaches it — what nothing calls — down
 * to where the calls end, the behavior wherever it falls, at the start, in
 * the middle or at the end. Read for a building block, it is the run of
 * calls any of its behaviors takes part in. Each entry point's calls in the
 * order they are made, each followed through before the next. A call to
 * what is already being followed (a cycle) is drawn and not followed again;
 * nor is a call to what was followed once already, higher up. What makes no
 * call of its own ends its branch.
 *
 * A behavior is a building block's method, so the block is the lifeline
 * and the behavior the call's label; read by modules, the module that
 * holds the block is.
 *
 * Not all of it is shown at first (`foldOf`): of the first entry point's
 * calls, the path to the behavior, the other calls each caller on it makes,
 * and the behavior's own calls; of the other entry points', the path alone.
 * The rest is folded, each run of it into one placeholder, opened alone or
 * all at once.
 */

/** What a lifeline stands for: each building block, or each module. */
export type Lifelines = 'block' | 'module';

interface Lifeline {
  id: string;
  name: string;
}

export interface SequenceCall {
  /** The same whatever is folded and however the lifelines are read. */
  id: string;
  /** The lifelines the call goes from and to, which may be one. */
  from: string;
  to: string;
  /** The behavior called, and its name. */
  callee: string;
  label: string;
  /**
   * `cycle`: what is called is already being followed, so it is not again;
   * `repeat`: it was followed further up, so its own calls are not drawn
   * twice; `null`: followed here.
   */
  mark: 'cycle' | 'repeat' | null;
  /** Whether the call is to the behavior the sequence is read for: where it falls. */
  through: boolean;
  /** Whether it is shown while the sequence is folded. */
  kept: boolean;
}

/**
 * How an entry point is reached: from outside what the model knows, into
 * its lifeline — a found message. Nothing in the model calls it, so this is
 * the one place the entry point is drawn as a call.
 */
interface SequenceStart {
  /** The same whatever is folded and however the lifelines are read. */
  id: string;
  lane: string;
  /** The entry point, and its name. */
  callee: string;
  label: string;
  /** Whether the entry point is the behavior the sequence is read for. */
  through: boolean;
}

/** The calls from one entry point. */
interface SequenceRun {
  /** The behavior, or manual process, the calls start at, and its lifeline. */
  entry: string;
  lane: string;
  start: SequenceStart;
  calls: SequenceCall[];
  /** Whether the limits cut this entry point's calls short. */
  cut: boolean;
}

export interface CallSequence {
  /** Each as it is first reached. */
  lifelines: Lifeline[];
  /** The lifeline of the behavior, or block, the sequence is read for. */
  through: string;
  runs: SequenceRun[];
  /** Whether the limits cut any of its runs short. */
  cut: boolean;
}

/** How deep calls are followed, and how many are drawn from each entry point, at most. */
export const SEQUENCE_LIMITS = { depth: 12, calls: 300 } as const;

/** Each element's calls, in the order of the calls, either way. */
export interface CallIndex {
  invokes: ReadonlyMap<string, readonly string[]>;
  invokedBy: ReadonlyMap<string, readonly string[]>;
  /** Each building block's behaviors that call or are called. */
  held: ReadonlyMap<string, readonly string[]>;
}

/** The invokes, read once, each way: they come in the order of the calls. */
export function callIndexOf(
  invokes: readonly Pair[],
  elements: ReadonlyMap<string, ExploredElement> = new Map(),
): CallIndex {
  const out = new Map<string, string[]>();
  const into = new Map<string, string[]>();
  for (const [from, to] of invokes) {
    out.set(from, [...(out.get(from) ?? []), to]);
    into.set(to, [...(into.get(to) ?? []), from]);
  }
  const held = new Map<string, string[]>();
  for (const id of new Set([...out.keys(), ...into.keys()])) {
    const element = elements.get(id);
    if (element?.kind !== 'behavior' || element.container === null) continue;
    held.set(element.container, [...(held.get(element.container) ?? []), id]);
  }
  return { invokes: out, invokedBy: into, held };
}

/** The behaviors a sequence read for `id` is about: its own, for a block; else itself. */
const behaviorsOf = (index: CallIndex, id: string): readonly string[] =>
  index.held.get(id) ?? [id];

/** Whether a sequence can be read for `id`: it, or one of its behaviors, calls or is called. */
export const hasCalls = (index: CallIndex, id: string): boolean =>
  index.invokes.has(id) || index.invokedBy.has(id) || index.held.has(id);

/**
 * Where the calls that reach these start: what nothing calls, up the
 * callers, nearest first. Themselves, when nothing calls them, or when all
 * that does is called round a cycle.
 */
export function entriesOf(index: CallIndex, ids: readonly string[]): string[] {
  const seen = new Set(ids);
  const entries: string[] = [];
  const queue = [...ids];
  for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
    const callers = index.invokedBy.get(at) ?? [];
    if (callers.length === 0) entries.push(at);
    for (const caller of callers)
      if (!seen.has(caller)) {
        seen.add(caller);
        queue.push(caller);
      }
  }
  return entries.length === 0 ? [...ids] : entries;
}

/** How many entry points the sequence of `start` — a behavior, or a block's behaviors — opens with. */
export const entryCountOf = (index: CallIndex, start: string): number =>
  entriesOf(index, behaviorsOf(index, start)).length;

/** The calls `start` — a behavior, or a block's behaviors — takes part in, from each entry point that reaches it, onto lifelines of the kind asked. */
export function callSequenceOf(
  index: CallIndex,
  elements: ReadonlyMap<string, ExploredElement>,
  start: string,
  lifelines: Lifelines,
): CallSequence {
  const focus = new Set(behaviorsOf(index, start));
  const lanes = new Map<string, Lifeline>();
  const laneOf = (id: string): string => {
    const lane = lifelineOf(elements, id, lifelines);
    if (!lanes.has(lane))
      lanes.set(lane, { id: lane, name: elements.get(lane)?.name ?? lane });
    return lane;
  };
  const runs = entriesOf(index, [...focus]).map((entry, at): SequenceRun => {
    const lane = laneOf(entry);
    // Counted for each entry point, so each reads the same picked alone or
    // among the others.
    let drawn = 0;
    let cut = false;
    const calls: SequenceCall[] = [];
    // Whether the behavior lies down each call.
    const onPath: boolean[] = [];
    // Whether the behavior made it.
    const byFocus: boolean[] = [];
    // Each entry point's calls are read whole: what another followed is followed again.
    const followed = new Set<string>([entry]);
    const follow = (
      id: string,
      path: ReadonlySet<string>,
      depth: number,
    ): boolean => {
      let reaches = false;
      for (const callee of index.invokes.get(id) ?? []) {
        if (drawn >= SEQUENCE_LIMITS.calls) {
          cut = true;
          return reaches;
        }
        const goesOn = (index.invokes.get(callee)?.length ?? 0) > 0;
        const mark = path.has(callee)
          ? 'cycle'
          : goesOn && followed.has(callee)
            ? 'repeat'
            : null;
        const own = calls.length;
        calls.push({
          id: `${at}.${own}`,
          from: laneOf(id),
          to: laneOf(callee),
          callee,
          label: elements.get(callee)?.name ?? callee,
          mark,
          through: focus.has(callee),
          kept: false,
        });
        onPath.push(false);
        byFocus.push(focus.has(id));
        drawn++;
        let below = false;
        if (mark === null) {
          followed.add(callee);
          if (goesOn && depth + 1 >= SEQUENCE_LIMITS.depth) cut = true;
          else if (goesOn)
            below = follow(callee, new Set([...path, callee]), depth + 1);
        }
        if (focus.has(callee) || below) {
          onPath[own] = true;
          reaches = true;
        }
      }
      return reaches;
    };
    follow(entry, new Set([entry]), 0);
    // Shown by default: the way to the behavior, and — from the first
    // entry point — what the behavior itself calls. All else is folded,
    // the entry point's other steps too.
    calls.forEach((call, own) => {
      call.kept =
        onPath[own] === true ||
        call.through ||
        (at === 0 && byFocus[own] === true);
    });
    const start: SequenceStart = {
      id: `${at}.in`,
      lane,
      callee: entry,
      label: elements.get(entry)?.name ?? entry,
      through: focus.has(entry),
    };
    return { entry, lane, start, calls, cut };
  });
  return {
    lifelines: [...lanes.values()],
    through: laneOf(start),
    runs,
    cut: runs.some((run) => run.cut),
  };
}

/** A run of calls folded away, drawn as one placeholder on the lifeline that makes the first of them. */
export interface Fold {
  /** The same however the lifelines are read: the first call's. */
  id: string;
  lane: string;
  /** How many calls it hides, and how many lifelines only they reach. */
  calls: number;
  lifelines: number;
}

type FoldedItem =
  | { kind: 'call'; call: SequenceCall }
  | { kind: 'fold'; fold: Fold };

export interface FoldedSequence {
  /** The lifelines the calls shown reach, each entry point's and the behavior's. */
  lifelines: Lifeline[];
  runs: { entry: string; start: SequenceStart; items: FoldedItem[] }[];
  shown: number;
  total: number;
}

/** The sequence with what is not kept folded, but for the folds opened — or all of them. */
export function foldOf(
  sequence: CallSequence,
  open: ReadonlySet<string> | 'all',
): FoldedSequence {
  const runs = sequence.runs.map(({ entry, start, calls }) => {
    const items: FoldedItem[] = [];
    let hidden: SequenceCall[] = [];
    const close = () => {
      const first = hidden[0];
      if (first === undefined) return;
      const id = `fold:${first.id}`;
      if (open === 'all' || open.has(id))
        items.push(...hidden.map((call) => ({ kind: 'call' as const, call })));
      else
        items.push({
          kind: 'fold',
          fold: { id, lane: first.from, calls: hidden.length, lifelines: 0 },
        });
      hidden = [];
    };
    for (const call of calls) {
      if (!call.kept) {
        hidden.push(call);
        continue;
      }
      close();
      items.push({ kind: 'call', call });
    }
    close();
    return { entry, start, items, calls };
  });
  const seen = new Set([
    sequence.through,
    ...sequence.runs.map(({ lane }) => lane),
  ]);
  for (const { items } of runs)
    for (const item of items)
      if (item.kind === 'call') {
        seen.add(item.call.from);
        seen.add(item.call.to);
      }
  // What each fold hides of the lifelines: those none of the calls shown reach.
  for (const { items, calls } of runs)
    for (const item of items) {
      if (item.kind !== 'fold') continue;
      const start = calls.findIndex(({ id }) => `fold:${id}` === item.fold.id);
      const lanes = new Set(
        calls
          .slice(start, start + item.fold.calls)
          .flatMap(({ from, to }) => [from, to])
          .filter((lane) => !seen.has(lane)),
      );
      item.fold.lifelines = lanes.size;
    }
  return {
    lifelines: sequence.lifelines.filter(({ id }) => seen.has(id)),
    runs: runs.map(({ entry, start, items }) => ({ entry, start, items })),
    shown: runs.reduce(
      (sum, { items }) =>
        sum + items.filter(({ kind }) => kind === 'call').length,
      0,
    ),
    total: sequence.runs.reduce((sum, { calls }) => sum + calls.length, 0),
  };
}

/** The lifeline an element is drawn on: its block for a behavior, else itself; or the module round that. */
export function lifelineOf(
  elements: ReadonlyMap<string, ExploredElement>,
  id: string,
  lifelines: Lifelines,
): string {
  const element = elements.get(id);
  const own =
    element?.kind === 'behavior' && element.container !== null
      ? element.container
      : id;
  if (lifelines === 'block') return own;
  for (
    let at = elements.get(own);
    at !== undefined;
    at = at.container === null ? undefined : elements.get(at.container)
  )
    if (at.kind === 'module') return at.id;
  return own;
}
