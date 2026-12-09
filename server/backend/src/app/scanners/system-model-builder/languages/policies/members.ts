import type { TechnicalMemberPolicy } from '../language-profile';

export function namedMembers(names: readonly string[]): TechnicalMemberPolicy {
  const set = new Set(names);
  return (method) => set.has(method.name);
}
