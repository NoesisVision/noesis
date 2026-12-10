import type {
  BuildingBlockRoleKind,
  CodeModelFile,
  NodeId,
  Parameter,
} from '../code-parsers/code-model';

interface AnnotatedText {
  readonly type: NodeId;
  readonly argument: string;
}

interface NamespaceApplicable {
  readonly type: NodeId;
  readonly applyOnNamespace: string;
}

export interface Vocabulary {
  readonly buildingBlocks: {
    readonly kinds: Readonly<Record<NodeId, BuildingBlockRoleKind>>;
    readonly name: string;
  };
  readonly behaviors: {
    readonly types: readonly NodeId[];
    readonly name: string | null;
  };
  readonly definition: AnnotatedText | null;
  readonly artifacts: {
    readonly library: AnnotatedText | null;
    readonly deployableUnit: AnnotatedText | null;
  };
  readonly exclusion: NamespaceApplicable | null;
  readonly layer: (NamespaceApplicable & { readonly name: string }) | null;
  readonly notSourceOfTruth: NodeId | null;
}

export type LiteralReader = (text: string) => string | null;

/** The members a parameter stands for in the language: a mark on the parameter is a mark on the member. */
export type ParameterMembers = (
  file: CodeModelFile,
) => ReadonlyMap<NodeId, Parameter>;
