import type { LanguageProfile } from '../language-profile';
import { namedMembers } from '../policies/members';
import { csharpMemberName } from './member-name';
import { useCaseSignature } from './use-case';

const TECHNICAL_MEMBERS = [
  'Equals',
  'GetHashCode',
  'GetType',
  'ToString',
  'Finalize',
  'MemberwiseClone',
  'Clone',
  'Deconstruct',
  'PrintMembers',
  'CompareTo',
  'op_Equality',
  'op_Inequality',
];

export const CSHARP: LanguageProfile = {
  technicalMember: namedMembers(TECHNICAL_MEMBERS),
  memberName: csharpMemberName,
  knownDelegateSignature: useCaseSignature,
};
