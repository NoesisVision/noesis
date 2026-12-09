import type { ParseManifestHeader } from './code-model';

const SETUP_SKILLS: Record<string, string> = {
  java: 'setup-java-scanner',
  csharp: 'setup-dotnet-scanner',
};

export function checkCodeModelSchema(
  { schemaVersion: written, generator, language }: ParseManifestHeader,
  reads: number,
): string | null {
  if (written === reads) return null;
  const found = `${generator.name} ${generator.version} wrote code model schema ${written}; this Noesis plugin reads schema ${reads}.`;
  if (written > reads) {
    return `${found} Update the plugin (/plugin update noesis-beta@noesis), or pin the parser to a release that writes schema ${reads} (its README lists them).`;
  }
  const skill = SETUP_SKILLS[language];
  return skill === undefined
    ? `${found} Update the parser to a release that writes schema ${reads}.`
    : `${found} Update the parser with the ${skill} skill.`;
}
