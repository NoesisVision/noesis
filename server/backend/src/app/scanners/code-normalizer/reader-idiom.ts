import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  TypeNode,
} from '../code-parsers/code-model';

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

export function noReaders(): ReaderIdiom {
  return () => [];
}
