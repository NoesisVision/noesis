import type { PlatformType, TypeRef } from '../code-parsers/code-model';

export function foldedName(name: string): string {
  return name.replace(/^_+/, '').toLowerCase();
}

function sameType(a: TypeRef, b: TypeRef): boolean {
  return typeKey(a) === typeKey(b);
}

export type SameType = (a: TypeRef, b: TypeRef) => boolean;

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
