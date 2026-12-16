import type { LanguageProfile } from '../language-profile';
import { namedMembers } from '../policies/members';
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
];

export const CSHARP: LanguageProfile = {
  technicalMember: namedMembers(TECHNICAL_MEMBERS),
  knownDelegateSignature: useCaseSignature,
};
