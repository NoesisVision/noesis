import type { Language } from '../../code-parsers/code-model';
import { CSHARP } from './dotnet/csharp';
import { JAVA } from './jvm/java';
import type { LanguageProfile } from './language-profile';

const PROFILES: Partial<Record<Language, LanguageProfile>> = {
  csharp: CSHARP,
  java: JAVA,
};

export function profileFor(language: Language): LanguageProfile {
  const profile = PROFILES[language];
  if (profile === undefined) {
    throw new Error(
      `The system model builder has no language profile for ${language} yet; the code model was read but cannot be built into a system model.`,
    );
  }
  return profile;
}
