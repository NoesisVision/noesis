import type { BuildingBlockRoleKind, NodeId } from '../code-parsers/code-model';

interface AnnotatedText {
  readonly type: NodeId;
  readonly argument: string;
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
}

export type LiteralReader = (text: string) => string | null;
