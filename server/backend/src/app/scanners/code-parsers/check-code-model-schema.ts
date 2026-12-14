import type { ParseManifestHeader } from './code-model';

const SETUP_SKILLS: Record<string, string> = {
  java: 'setup-java-scanner',
  csharp: 'setup-dotnet-scanner',
};

/** "schema 2", or "schemas 1 and 2" (or "schema 1 or 2"). */
function schemas(versions: readonly number[], joiner: 'and' | 'or'): string {
  if (versions.length === 1) return `schema ${versions[0]}`;
  const list = `${versions.slice(0, -1).join(', ')} ${joiner} ${versions.at(-1)}`;
  return joiner === 'and' ? `schemas ${list}` : `schema ${list}`;
}

/**
 * Null when this service reads the schema a parser wrote, else why not and
 * what to do about it. `reads` lists the schemas read, in ascending order.
 */
export function checkCodeModelSchema(
  { schemaVersion: written, generator, language }: ParseManifestHeader,
  reads: readonly number[],
): string | null {
  if (reads.includes(written)) return null;
  const newest = Math.max(...reads);
  const found = `${generator.name} ${generator.version} wrote code model schema ${written}; this Noesis plugin reads ${schemas(reads, 'and')}.`;
  if (written > newest) {
    return `${found} Update the plugin (/plugin update noesis-beta@noesis), or pin the parser to a release that writes ${schemas(reads, 'or')} (its README lists them).`;
  }
  const skill = SETUP_SKILLS[language];
  return skill === undefined
    ? `${found} Update the parser to a release that writes ${schemas(reads, 'or')}.`
    : `${found} Update the parser with the ${skill} skill.`;
}
