import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  PropertyNode,
  TypeNode,
  TypeRef,
} from '../code-parsers/code-model';

interface ExposedState {
  readonly member: PropertyNode | FieldNode;
  readonly reader: MethodNode | null;
}

export type StateIdiom = (
  type: TypeNode,
  members: readonly DeclarationNode[],
) => ExposedState[];

export function all(...idioms: readonly StateIdiom[]): StateIdiom {
  return (type, members) => idioms.flatMap((idiom) => idiom(type, members));
}

export function publicProperties(): StateIdiom {
  return (_type, members) =>
    members.flatMap((member) =>
      member.kind === 'property' && member.visibility === 'public'
        ? [{ member, reader: null }]
        : [],
    );
}

export function publicFields(): StateIdiom {
  return (_type, members) =>
    members.flatMap((member) =>
      member.kind === 'field' && member.visibility === 'public'
        ? [{ member, reader: null }]
        : [],
    );
}

export function backingFieldsFoldedIntoProperties(
  idiom: StateIdiom,
): StateIdiom {
  return (type, members) => {
    const exposed = idiom(type, members);
    const properties = new Set(
      exposed
        .filter(({ member }) => member.kind === 'property')
        .map(({ member }) => foldedName(member.name)),
    );
    return exposed.filter(
      ({ member }) =>
        member.kind !== 'field' || !properties.has(foldedName(member.name)),
    );
  };
}

function foldedName(name: string): string {
  return name.replace(/^_+/, '').toLowerCase();
}

export function sameType(a: TypeRef, b: TypeRef): boolean {
  return typeKey(a) === typeKey(b);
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
