import { z } from 'zod';
import type { SystemModelConfig } from '#backend/app/scanners/system-model-builder/shared/system-model-config';

const CSharpParserSettings = z.strictObject({
  language: z.literal('csharp'),
});

export const JavaParserSettings = z.strictObject({
  language: z.literal('java'),
  command: z.array(z.string()).min(1),
  installHint: z.string().optional(),
});
export type JavaParserSettings = z.infer<typeof JavaParserSettings>;

export const CodeParserSettings = z.discriminatedUnion('language', [
  CSharpParserSettings,
  JavaParserSettings,
]);
export type CodeParserSettings = z.infer<typeof CodeParserSettings>;

export interface RepositorySettings extends SystemModelConfig {
  readonly parser: CodeParserSettings;
}

export interface ScannerSettingsRepository {
  repositorySettings(): Promise<RepositorySettings>;
}
