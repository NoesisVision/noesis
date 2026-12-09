import type { ScanLog, ScanSummary } from '#backend/app/scanners/scan-log';
import type { BuildDiagnostic } from '#backend/app/scanners/system-model-builder/shared/diagnostics';
import { serverLogger } from '#backend/platform/logging/logging';

/** A scan's report in the service log, under the `scanner` category. */
export class ServerScanLog implements ScanLog {
  private readonly log = serverLogger('scanner');

  buildDiagnostics(diagnostics: readonly BuildDiagnostic[]): void {
    for (const { level, message, source } of diagnostics) {
      const where = source === null ? '' : ` ({path}:{line})`;
      this.log[level](`${message}${where}`, {
        path: source?.path,
        line: source?.startLine,
      });
    }
  }

  scanned(summary: ScanSummary): void {
    this.log.info(
      'Scanned {name}: {artifacts} {language} artifacts in {parseMs} ms, normalized in {normalizeMs} ms, metadata read in {metadataMs} ms, built {blocks} building blocks and {behaviors} behaviors in {buildMs} ms',
      { ...summary },
    );
  }
}
