import type { JavaParserSettings } from '#backend/app/scanners/scanner-settings.repository';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { CommandCodeParser, fillCommand } from './command-code-parser';

export interface JavaParserDeps {
  noesis: NoesisDir;
  settings: JavaParserSettings;
}

export class JavaParser extends CommandCodeParser {
  private readonly settings: JavaParserSettings;

  constructor({ noesis, settings }: JavaParserDeps) {
    super(noesis, 'java');
    this.settings = settings;
  }

  protected override async commandLine(
    root: string,
    name: string,
    outDir: string,
  ): Promise<readonly string[]> {
    return fillCommand(this.settings.command, { out: outDir, root, name });
  }

  protected override installHint(): string {
    return (
      this.settings.installHint ??
      'Install the tool the "command" of .noesis/settings.json names, so that it runs from the repository root.'
    );
  }
}
