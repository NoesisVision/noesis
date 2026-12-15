import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { CommandCodeParser } from './command-code-parser';

const DEFAULT_COMMAND = ['noesis-parse-csharp'];
const CACHE_DIR = ['cache', 'parser', 'csharp'] as const;

export interface CSharpParserDeps {
  noesis: NoesisDir;
  command?: readonly string[];
}

export class CSharpParser extends CommandCodeParser {
  private readonly command: readonly string[];

  constructor({ noesis, command = DEFAULT_COMMAND }: CSharpParserDeps) {
    super(noesis, 'csharp');
    this.command = command;
  }

  protected override async commandLine(
    root: string,
    name: string,
    outDir: string,
  ): Promise<readonly string[]> {
    return [
      ...this.command,
      root,
      '--out',
      outDir,
      '--repository-root',
      root,
      '--repository',
      name,
      '--cache',
      this.noesis.resolve(...CACHE_DIR),
    ];
  }

  protected override installHint(): string {
    return 'Install the .NET parser (code-parsers/dotnet, `dotnet tool install`) so that it is on the PATH.';
  }
}
