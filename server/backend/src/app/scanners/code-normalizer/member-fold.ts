import type { PlatformType, TypeRef } from '../code-parsers/code-model';

/** A member's name without what a naming convention adds: `_total`, `Total` and `total` are one name. */
export function foldedName(name: string): string {
  return name.replace(/^_+/, '').toLowerCase();
}

/** Whether two references name one type, nullable or not. */
function sameType(a: TypeRef, b: TypeRef): boolean {
  return typeKey(a) === typeKey(b);
}

export type SameType = (a: TypeRef, b: TypeRef) => boolean;

/**
 * Whether two references hold one type and as many of it, whatever
 * collection or wrapper of the platform each holds it in: `List<Order>` and
 * `IReadOnlyList<Order>` both hold many `Order`. A collection and an array
 * hold many, a wrapper as many as what it wraps: `List<Order>` and `Order`
 * are not the same.
 */
export function sameHeldType(platformTypes: readonly PlatformType[]): SameType {
  const kinds = new Map(platformTypes.map(({ type, kind }) => [type, kind]));
  const heldBy = (ref: TypeRef, many: boolean): Held => {
    if (ref.kind === 'array') return heldBy(ref.element, true);
    if (ref.kind !== 'named') return { ref, many };
    const kind = kinds.get(ref.type);
    const [first] = ref.typeArguments;
    if (first === undefined || (kind !== 'collection' && kind !== 'wrapper')) {
      return { ref, many };
    }
    return heldBy(first, many || kind === 'collection');
  };
  return (a, b) => {
    const heldByA = heldBy(a, false);
    const heldByB = heldBy(b, false);
    return heldByA.many === heldByB.many && sameType(heldByA.ref, heldByB.ref);
  };
}

interface Held {
  readonly ref: TypeRef;
  readonly many: boolean;
}

function typeKey(ref: TypeRef): string {
  return JSON.stringify(ref, (key, value: unknown) => {
    if (key === 'nullable') return undefined;
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return value;
    }
    return Object.fromEntries(
      Object.entries(value).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)),
    );
  });
}
