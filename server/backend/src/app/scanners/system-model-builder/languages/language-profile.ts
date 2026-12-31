import type {
  MethodNode,
  NodeId,
  Signature,
  TypeRef,
} from '../../code-parsers/code-model';
import type { CodeIndex } from '../code/code-index';

export type TechnicalMemberPolicy = (
  method: MethodNode,
  code: CodeIndex,
) => boolean;

export type MemberNamePolicy = (
  method: MethodNode,
  typeName: (type: TypeRef) => string,
) => string;

export type KnownDelegateSignature = (
  delegate: NodeId,
  typeArguments: readonly TypeRef[],
) => Signature | null;

export interface LanguageProfile {
  readonly technicalMember: TechnicalMemberPolicy;
  readonly memberName: MemberNamePolicy;
  readonly knownDelegateSignature: KnownDelegateSignature;
}
