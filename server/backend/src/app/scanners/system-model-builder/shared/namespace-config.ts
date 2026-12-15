import { z } from 'zod';

export const NamespaceConfigSchema = z.object({
  namespacePartsToSkip: z.array(z.string()).default([]),
  namespacesToExclude: z.array(z.string()).default([]),
});
export type NamespaceConfigInput = z.input<typeof NamespaceConfigSchema>;

export class NamespaceConfig {
  private readonly partsToSkip: string[][];
  private readonly patternsToExclude: string[][];

  private constructor({
    namespacePartsToSkip,
    namespacesToExclude,
  }: z.infer<typeof NamespaceConfigSchema>) {
    this.partsToSkip = namespacePartsToSkip
      .filter((parts) => parts !== '')
      .map((parts) => parts.split('.'));
    this.patternsToExclude = namespacesToExclude
      .filter((pattern) => pattern !== '')
      .map((pattern) => pattern.split('.'));
  }

  static of(config: NamespaceConfigInput = {}): NamespaceConfig {
    return new NamespaceConfig(NamespaceConfigSchema.parse(config));
  }

  modulePathOf(namespace: string): string[] | null {
    if (this.excludes(namespace)) return null;
    const kept = this.partsToSkip.reduce(withoutSequence, namespace.split('.'));
    return kept.length === 0 ? null : kept;
  }

  /** Whether a pattern of `namespacesToExclude` matches the namespace (R3.2). */
  excludes(namespace: string): boolean {
    const parts = namespace.split('.');
    return this.patternsToExclude.some((pattern) => matches(pattern, parts));
  }
}

function matches(pattern: string[], parts: string[]): boolean {
  if (pattern.length === 0) return parts.length === 0;
  const [token, ...restOfPattern] = pattern;
  if (token === '*') {
    for (let skipped = 0; skipped <= parts.length; skipped++) {
      if (matches(restOfPattern, parts.slice(skipped))) return true;
    }
    return false;
  }
  return parts[0] === token && matches(restOfPattern, parts.slice(1));
}

function withoutSequence(parts: string[], sequence: string[]): string[] {
  const result: string[] = [];
  let i = 0;
  while (i < parts.length) {
    if (sequence.every((part, j) => parts[i + j] === part)) {
      i += sequence.length;
    } else {
      result.push(parts[i]!);
      i++;
    }
  }
  return result;
}
