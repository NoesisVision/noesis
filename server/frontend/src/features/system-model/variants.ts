import { reachedFrom } from '#/shared/collections.ts';
import type { CallIndex } from './call-sequence.ts';
import type {
  Exploration,
  ExploredElement,
  Slot,
} from './system-model-exploration.ts';

type Elements = ReadonlyMap<string, ExploredElement>;

type Explored = Pick<Exploration, 'edges' | 'slots'>;

interface Family {
  contract: ExploredElement;
  variants: number;
  below: number;
}

export interface Families {
  listed: readonly Family[];
  of: ReadonlyMap<string, readonly string[]>;
}

type Fulfilment =
  | { own: ExploredElement; from?: never }
  | { own?: never; from: ExploredElement };

export interface Variant {
  element: ExploredElement;
  depth: number;
  fulfils: readonly Fulfilment[];
  state: readonly Slot[];
  adds: readonly ExploredElement[];
  calls: readonly ExploredElement[];
  alsoExtends: readonly ExploredElement[];
}

export interface Outsider {
  behavior: ExploredElement;
  holder: ExploredElement | null;
}

export interface Variants {
  contract: ExploredElement;
  behaviors: readonly ExploredElement[];
  variants: readonly Variant[];
  chosenBy: readonly Outsider[];
  usedBy: readonly Outsider[];
}

const NONE: readonly string[] = [];

const byName = (a: ExploredElement, b: ExploredElement) =>
  a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

function linesOf({ edges }: Explored) {
  const below = new Map<string, string[]>();
  const above = new Map<string, string[]>();
  for (const [from, to] of edges.extends) {
    below.set(to, [...(below.get(to) ?? []), from]);
    above.set(from, [...(above.get(from) ?? []), to]);
  }
  return { below, above };
}

const underOf = (below: ReadonlyMap<string, readonly string[]>, id: string) =>
  reachedFrom(below, id).slice(1);

export function familiesOf(explored: Explored, elements: Elements): Families {
  const { below, above } = linesOf(explored);
  const listed = [...below.keys()]
    .flatMap((id): Family[] => {
      const contract = elements.get(id);
      const variants = below.get(id)?.length ?? 0;
      return contract === undefined
        ? []
        : [
            {
              contract,
              variants,
              below: underOf(below, id).length - variants,
            },
          ];
    })
    .toSorted(
      (a, b) =>
        b.variants + b.below - (a.variants + a.below) ||
        byName(a.contract, b.contract),
    );
  const of = new Map<string, string[]>();
  for (const id of new Set([...below.keys(), ...above.keys()]))
    of.set(id, [...(below.has(id) ? [id] : []), ...(above.get(id) ?? NONE)]);
  return { listed, of };
}

const keyOf = ({ slots }: Explored, behavior: ExploredElement) => {
  const name = behavior.name.replace(/\(.*$/u, '');
  const inputs = (slots.of.get(behavior.id) ?? [])
    .filter(({ relation }) => relation === 'input')
    .map(({ typeName }) => typeName);
  return `${name}(${inputs.join(', ')})`;
};

export function variantsOf(
  explored: Explored,
  calls: CallIndex,
  elements: Elements,
  id: string,
): Variants | null {
  const contract = elements.get(id);
  const { below, above } = linesOf(explored);
  if (contract === undefined || !below.has(id)) return null;
  const { slots } = explored;
  const family = new Set([id, ...underOf(below, id)]);
  const exposedBy = (block: string) =>
    (slots.behaviors.get(block) ?? []).flatMap(
      (behavior) => elements.get(behavior.id) ?? [],
    );
  const asked = exposedBy(id);
  const keys = asked.map((behavior) => keyOf(explored, behavior));
  const signed = (behavior: ExploredElement): ExploredElement => ({
    ...behavior,
    name: keyOf(explored, behavior),
  });
  const holderOf = (behavior: string) =>
    elements.get(behavior)?.container ?? null;
  const within = (behavior: string) => family.has(holderOf(behavior) ?? '');
  const fulfilmentOf = (variant: string, key: string): Fulfilment => {
    for (const each of reachedFrom(above, variant)) {
      if (each === id || !family.has(each)) continue;
      const own = exposedBy(each).find(
        (behavior) => keyOf(explored, behavior) === key,
      );
      const block = elements.get(each);
      if (own !== undefined && block !== undefined)
        return each === variant ? { own } : { from: block };
    }
    return { from: contract };
  };
  const rowOf = (element: ExploredElement, depth: number): Variant => {
    const exposed = exposedBy(element.id);
    const called = new Set(
      exposed.flatMap(({ id: behavior }) =>
        (calls.invokes.get(behavior) ?? NONE).flatMap((callee) => {
          const holder = holderOf(callee);
          return holder !== null && holder !== element.id && family.has(holder)
            ? [holder]
            : [];
        }),
      ),
    );
    return {
      element,
      depth,
      fulfils: keys.map((key) => fulfilmentOf(element.id, key)),
      state: (slots.of.get(element.id) ?? []).filter(
        ({ relation }) => relation === 'state',
      ),
      adds: exposed
        .filter((behavior) => !keys.includes(keyOf(explored, behavior)))
        .map(signed),
      calls: [...called].flatMap((block) => elements.get(block) ?? []),
      alsoExtends: (above.get(element.id) ?? NONE).flatMap((parent) =>
        family.has(parent) ? [] : (elements.get(parent) ?? []),
      ),
    };
  };
  const rowsUnder = (parent: string, way: readonly string[]): Variant[] =>
    (below.get(parent) ?? NONE)
      .flatMap((variant) => elements.get(variant) ?? [])
      .filter((variant) => !way.includes(variant.id))
      .toSorted(byName)
      .flatMap((variant) => [
        rowOf(variant, way.length - 1),
        ...rowsUnder(variant.id, [...way, variant.id]),
      ]);
  const outside = (behaviors: Iterable<string>): Outsider[] =>
    [...new Set(behaviors)]
      .filter((behavior) => !within(behavior))
      .flatMap((behavior) => elements.get(behavior) ?? [])
      .toSorted(byName)
      .map((behavior) => ({
        behavior,
        holder: elements.get(behavior.container ?? '') ?? null,
      }));
  const typedBy = (relation: Slot['relation']) =>
    [...slots.of].flatMap(([holder, held]) =>
      held.some((slot) => slot.relation === relation && slot.type === id)
        ? [holder]
        : [],
    );
  return {
    contract,
    behaviors: asked.map(signed),
    variants: rowsUnder(id, [id]),
    chosenBy: outside(typedBy('output')),
    usedBy: outside([
      ...typedBy('input'),
      ...asked.flatMap((behavior) => calls.invokedBy.get(behavior.id) ?? []),
    ]),
  };
}
