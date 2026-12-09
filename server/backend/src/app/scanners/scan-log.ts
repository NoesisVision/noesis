import type { Language } from '#backend/app/scanners/code-parsers/code-model';
import type { BuildDiagnostic } from '#backend/app/scanners/system-model-builder/shared/diagnostics';

export interface ScanSummary {
  readonly name: string;
  readonly language: Language;
  readonly artifacts: number;
  readonly parseMs: number;
  readonly normalizeMs: number;
  readonly metadataMs: number;
  readonly blocks: number;
  readonly behaviors: number;
  readonly buildMs: number;
}

export interface ScanLog {
  buildDiagnostics(diagnostics: readonly BuildDiagnostic[]): void;
  scanned(summary: ScanSummary): void;
}
