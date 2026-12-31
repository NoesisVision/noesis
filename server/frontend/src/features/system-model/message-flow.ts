import { reachedFrom } from '#/shared/collections.ts';
import { MESSAGES } from '#/shared/model/building-block-kinds.ts';
import type {
  Exploration,
  ExploredElement,
} from './system-model-exploration.ts';

type Elements = ReadonlyMap<string, ExploredElement>;

type Joined = ReadonlyMap<string, readonly string[]>;

export interface MessageIndex {
  taken: Joined;
  given: Joined;
  takers: Joined;
  givers: Joined;
  runs: Joined;
  actors: Joined;
  exposed: Joined;
  above: Joined;
  invoked: Joined;
}

interface FlowRun {
  behavior: ExploredElement;
  holder: ExploredElement | null;
}

interface FlowTaker {
  step: FlowStep;
  recorded: boolean;
}

export interface FlowResult {
  message: ExploredElement;
  takers: readonly FlowTaker[];
}

export interface FlowStep extends FlowRun {
  chain: readonly FlowRun[];
  actors: readonly ExploredElement[];
  asks: readonly ExploredElement[];
  results: readonly FlowResult[];
}

const NONE: readonly string[] = [];

const isMessage = (element: ExploredElement | undefined) =>
  element?.pattern != null && MESSAGES.includes(element.pattern);

class Joins {
  private readonly held = new Map<string, string[]>();

  add(from: string, to: string): void {
    const found = this.held.get(from) ?? [];
    if (!found.includes(to)) this.held.set(from, [...found, to]);
  }

  read(): Joined {
    return this.held;
  }
}

export function messageIndexOf(
  { edges, slots }: Pick<Exploration, 'edges' | 'slots'>,
  elements: Elements,
): MessageIndex {
  const taken = new Joins();
  const given = new Joins();
  const takers = new Joins();
  const givers = new Joins();
  for (const [holder, held] of slots.of)
    for (const { relation, type } of held) {
      if (relation === 'state' || !isMessage(elements.get(type))) continue;
      (relation === 'input' ? taken : given).add(holder, type);
      (relation === 'input' ? takers : givers).add(type, holder);
    }
  const runs = new Joins();
  const actors = new Joins();
  const invoked = new Joins();
  for (const [actor, behavior] of edges.actorInvokes) {
    runs.add(actor, behavior);
    actors.add(behavior, actor);
  }
  for (const [from, to] of edges.invokes)
    (elements.get(from)?.kind === 'behavior' ? invoked : runs).add(from, to);
  const above = new Joins();
  for (const [from, to] of edges.extends) above.add(from, to);
  return {
    taken: taken.read(),
    given: given.read(),
    takers: takers.read(),
    givers: givers.read(),
    runs: runs.read(),
    actors: actors.read(),
    exposed: new Map(
      [...slots.behaviors].map(([holder, behaviors]) => [
        holder,
        behaviors.map(({ id }) => id),
      ]),
    ),
    above: above.read(),
    invoked: invoked.read(),
  };
}

const known = (elements: Elements, ids: readonly string[] = NONE) =>
  ids.flatMap((id) => elements.get(id) ?? []);

function takersOf(
  index: MessageIndex,
  elements: Elements,
  message: string,
): string[] {
  const takers = [
    ...new Set(
      reachedFrom(index.above, message).flatMap(
        (type) => index.takers.get(type) ?? NONE,
      ),
    ),
  ];
  const holderOf = (behavior: string) =>
    elements.get(behavior)?.container ?? behavior;
  const holders = new Set(takers.map(holderOf));
  return takers.filter(
    (taker) =>
      !reachedFrom(index.above, holderOf(taker))
        .slice(1)
        .some((contract) => holders.has(contract)),
  );
}

const runOf = (elements: Elements, behavior: ExploredElement): FlowRun => ({
  behavior,
  holder: elements.get(behavior.container ?? '') ?? null,
});

function stepOf(
  index: MessageIndex,
  elements: Elements,
  behavior: ExploredElement,
  path: readonly string[],
  ran: ReadonlySet<string>,
): FlowStep {
  const { id } = behavior;
  const starts = path.length === 0;
  const way = [...path, id];
  const reached = reachedFrom(index.invoked, id);
  const run = new Set([...ran, ...reached]);
  return {
    ...runOf(elements, behavior),
    chain: known(
      elements,
      reached.filter((each) => !ran.has(each)),
    ).map((each) => runOf(elements, each)),
    actors: starts ? known(elements, index.actors.get(id)) : [],
    asks: starts ? known(elements, index.taken.get(id)) : [],
    results: known(elements, index.given.get(id)).map((message) => ({
      message,
      takers: known(
        elements,
        takersOf(index, elements, message.id).filter(
          (taker) => !way.includes(taker),
        ),
      ).map((taker) => ({
        step: stepOf(index, elements, taker, way, run),
        recorded: (index.invoked.get(id) ?? NONE).includes(taker.id),
      })),
    })),
  };
}

function startsOf(
  index: MessageIndex,
  elements: Elements,
  id: string,
): readonly string[] {
  const element = elements.get(id);
  const handles = (behavior: string) =>
    index.taken.has(behavior) || index.given.has(behavior);
  if (element?.kind === 'behavior') return handles(id) ? [id] : NONE;
  if (element?.kind !== 'building_block') return index.runs.get(id) ?? NONE;
  return isMessage(element)
    ? [
        ...new Set([
          ...(index.givers.get(id) ?? NONE),
          ...(index.takers.get(id) ?? NONE),
        ]),
      ]
    : (index.exposed.get(id) ?? NONE).filter(handles);
}

export const hasMessageFlow = (
  index: MessageIndex,
  elements: Elements,
  id: string,
): boolean => startsOf(index, elements, id).length > 0;

const reactingIn = (step: FlowStep): string[] =>
  step.results.flatMap(({ takers }) =>
    takers.flatMap((taker) => [
      taker.step.behavior.id,
      ...reactingIn(taker.step),
    ]),
  );

export function messageFlowOf(
  index: MessageIndex,
  elements: Elements,
  id: string,
): FlowStep[] {
  const steps = known(elements, startsOf(index, elements, id))
    .map((behavior) => stepOf(index, elements, behavior, [], new Set()))
    .toSorted(
      (a, b) =>
        a.behavior.name.localeCompare(b.behavior.name) ||
        a.behavior.id.localeCompare(b.behavior.id),
    );
  const reacting = new Set(steps.flatMap(reactingIn));
  const first = steps.filter(({ behavior }) => !reacting.has(behavior.id));
  return first.length === 0 ? steps : first;
}
