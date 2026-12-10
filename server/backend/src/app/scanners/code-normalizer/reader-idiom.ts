import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  TypeNode,
} from '../code-parsers/code-model';

/** A member the type holds and the method the language reads it through: a getter is one with its field. */
interface ReadMember {
  readonly member: FieldNode;
  readonly reader: MethodNode;
}

export type ReaderIdiom = (
  type: TypeNode,
  members: readonly DeclarationNode[],
) => ReadMember[];

export function allReaders(...idioms: readonly ReaderIdiom[]): ReaderIdiom {
  return (type, members) => idioms.flatMap((idiom) => idiom(type, members));
}

/** A language whose members are read as they are: C# reads a property, which is the member itself. */
export function noReaders(): ReaderIdiom {
  return () => [];
}
