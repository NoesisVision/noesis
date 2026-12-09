import type { CodeIndex } from '../code/code-index';
import type { LanguageProfile } from '../languages/language-profile';
import type { Diagnostics } from '../shared/diagnostics';
import type { SystemModelConfig } from '../shared/system-model-config';

export interface BuildContext {
  readonly code: CodeIndex;
  readonly profile: LanguageProfile;
  readonly config: SystemModelConfig;
  readonly diagnostics: Diagnostics;
}
