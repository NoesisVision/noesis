import type { CodeModelFile, ParseManifest } from './code-model';

export interface ParsedCode {
  readonly manifest: ParseManifest;
  readonly files: readonly CodeModelFile[];
}

export interface CodeParser {
  parse(): Promise<ParsedCode>;
}
