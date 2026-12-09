import type { MethodNode } from '../../code-parsers/code-model';
import type { CodeIndex } from '../code/code-index';

export type TechnicalMemberPolicy = (
  method: MethodNode,
  code: CodeIndex,
) => boolean;

export interface LanguageProfile {
  readonly technicalMember: TechnicalMemberPolicy;
}
