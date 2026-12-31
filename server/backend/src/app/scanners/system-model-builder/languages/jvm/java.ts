import type { LanguageProfile } from '../language-profile';
import { namedMembers } from '../policies/members';

const TECHNICAL_MEMBERS = [
  'equals',
  'hashCode',
  'toString',
  'clone',
  'finalize',
  'compareTo',
  'getClass',
  'wait',
  'notify',
  'notifyAll',
];

export const JAVA: LanguageProfile = {
  technicalMember: namedMembers(TECHNICAL_MEMBERS),
  memberName: ({ name }) => name,
  knownDelegateSignature: () => null,
};
