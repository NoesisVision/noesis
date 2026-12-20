import type { Pair } from './exploration-relations.ts';
import type { ExploredElement } from './exploration.model.ts';

export type Lifelines = 'block' | 'module';

interface Lifeline {
  id: string;
  name: string;
}

export interface SequenceCall {
  id: string;
  from: string;
  to: string;
  caller: string;
  callee: string;
  label: string;
  mark: 'cycle' | 'repeat' | null;
  through: boolean;
  kept: boolean;
}

interface SequenceStart {
  id: string;
  lane: string;
  callee: string;
  label: string;
  through: boolean;
}

interface SequenceRun {
  entry: string;
  lane: string;
  start: SequenceStart;
  calls: SequenceCall[];
  cut: boolean;
}

export interface CallSequence {
  lifelines: Lifeline[];
  through: string;
  runs: SequenceRun[];
  cut: boolean;
}

export const SEQUENCE_LIMITS = { depth: 12, calls: 300 } as const;

export interface CallIndex {
  invokes: ReadonlyMap<string, readonly string[]>;
  invokedBy: ReadonlyMap<string, readonly string[]>;
  held: ReadonlyMap<string, readonly string[]>;
}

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

const behaviorsOf = (index: CallIndex, id: string): readonly string[] =>
  index.held.get(id) ?? [id];

export const hasCalls = (index: CallIndex, id: string): boolean =>
  index.invokes.has(id) || index.invokedBy.has(id) || index.held.has(id);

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

export const entryCountOf = (index: CallIndex, start: string): number =>
  entriesOf(index, behaviorsOf(index, start)).length;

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
    let drawn = 0;
    let cut = false;
    const calls: SequenceCall[] = [];
    const onPath: boolean[] = [];
    const byFocus: boolean[] = [];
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
          caller: id,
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

export function runOf(sequence: CallSequence, entry: string): CallSequence {
  const run =
    sequence.runs.find((each) => each.entry === entry) ?? sequence.runs[0]!;
  const byId = new Map(sequence.lifelines.map((line) => [line.id, line]));
  const used = new Set([
    run.lane,
    ...run.calls.flatMap(({ from, to }) => [from, to]),
    sequence.through,
  ]);
  return {
    ...sequence,
    lifelines: [...used].flatMap((id) => {
      const line = byId.get(id);
      return line === undefined ? [] : [line];
    }),
    runs: [run],
    cut: run.cut,
  };
}

export function callKeyOf(caller: string, callee: string): string {
  return `${caller}->${callee}`;
}

export interface Fold {
  id: string;
  lane: string;
  calls: number;
  lifelines: number;
}

type FoldedItem =
  | { kind: 'call'; call: SequenceCall }
  | { kind: 'fold'; fold: Fold };

export interface FoldedSequence {
  lifelines: Lifeline[];
  runs: { entry: string; start: SequenceStart; items: FoldedItem[] }[];
  shown: number;
  total: number;
}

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
