import type { SourceLocation } from '#backend/app/system-model/system-model';
import type { DeclarationNode } from '../../code-parsers/code-model';
import { locationOrNull } from './source-location';

export interface BuildDiagnostic {
  readonly level: 'info' | 'debug';
  readonly message: string;
  readonly source: SourceLocation | null;
}

export class Diagnostics {
  private readonly items: BuildDiagnostic[] = [];

  get all(): readonly BuildDiagnostic[] {
    return this.items;
  }

  info(message: string, node: DeclarationNode): void {
    this.items.push({ level: 'info', message, source: locationOrNull(node) });
  }

  debug(message: string, node: DeclarationNode): void {
    this.items.push({ level: 'debug', message, source: locationOrNull(node) });
  }
}
