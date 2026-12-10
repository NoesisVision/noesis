import type { SourceLocation } from '#backend/app/system-model/system-model';
import type { DeclarationNode } from '../../code-parsers/code-model';
import { locationOrNull } from './source-location';

/** By severity, the gravest first: `warning`, then `info`, then `debug`. */
type DiagnosticLevel = 'warning' | 'info' | 'debug';

export interface BuildDiagnostic {
  readonly level: DiagnosticLevel;
  readonly message: string;
  readonly source: SourceLocation | null;
}

export class Diagnostics {
  private readonly items: BuildDiagnostic[] = [];

  get all(): readonly BuildDiagnostic[] {
    return this.items;
  }

  warning(message: string, node: DeclarationNode): void {
    this.items.push({
      level: 'warning',
      message,
      source: locationOrNull(node),
    });
  }

  info(message: string, node: DeclarationNode): void {
    this.items.push({ level: 'info', message, source: locationOrNull(node) });
  }

  infoAt(message: string, source: SourceLocation | null): void {
    this.items.push({ level: 'info', message, source });
  }

  debug(message: string, node: DeclarationNode): void {
    this.items.push({ level: 'debug', message, source: locationOrNull(node) });
  }

  debugAt(message: string, source: SourceLocation | null): void {
    this.items.push({ level: 'debug', message, source });
  }
}
