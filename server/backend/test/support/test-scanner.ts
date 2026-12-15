import { GitSourceRepository } from '#backend/adapters/out/scanners/git-source-repository';
import { ServerScanLog } from '#backend/adapters/out/scanners/server-scan-log';
import { ScannerSettingsFileRepository } from '#backend/adapters/out/store/scanner-settings.repository';
import type { Clock } from '#backend/app/clock';
import type { CodeParser } from '#backend/app/scanners/code-parsers/code-parser';
import { Scanner } from '#backend/app/scanners/scanner';
import type { ScannerFactory } from '#backend/app/scanners/scanner-factory';
import type { CodeParserSettings } from '#backend/app/scanners/scanner-settings.repository';
import type { NamespaceConfig } from '#backend/app/scanners/system-model-builder/shared/namespace-config';
import { SystemModelBuilder } from '#backend/app/scanners/system-model-builder/system-model-builder';
import type { SystemModel } from '#backend/app/system-model/system-model';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

export function scannerOver(
  noesis: NoesisDir,
  parser: CodeParser,
  namespaces: NamespaceConfig,
  clock: Clock,
): Scanner {
  return new Scanner({
    parser,
    builder: new SystemModelBuilder({ namespaces }),
    repository: new GitSourceRepository(noesis.root),
    clock,
    log: new ServerScanLog(),
  });
}

export function settingsScanner(
  noesis: NoesisDir,
  parser: (settings: CodeParserSettings) => CodeParser,
  clock: Clock,
): Pick<Scanner, 'scan'> {
  const settings = new ScannerSettingsFileRepository(noesis);
  return {
    scan: async () => {
      const repository = await settings.repositorySettings();
      return scannerOver(
        noesis,
        parser(repository.parser),
        repository.namespaces,
        clock,
      ).scan();
    },
  };
}

export type FakeScanner = Pick<Scanner, 'scan'>;

export function fakeScannerFactory(
  create: () => Promise<FakeScanner>,
): ScannerFactory {
  return { create } as unknown as ScannerFactory;
}

export function scannerFinding(model: SystemModel): ScannerFactory {
  return fakeScannerFactory(() =>
    Promise.resolve({ scan: () => Promise.resolve(model) }),
  );
}
