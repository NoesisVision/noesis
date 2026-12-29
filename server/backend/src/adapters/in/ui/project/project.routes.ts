import { Hono } from 'hono';
import type {
  ScannerStack,
  ScanningState,
} from '#backend/app/scanners/scanner-setup';

export interface ProjectDeps {
  projectName: string;
  scanningState: () => Promise<ScanningState>;
  scannerStack: () => Promise<ScannerStack | null>;
}

export function createProjectApp(deps: ProjectDeps) {
  const { projectName, scanningState, scannerStack } = deps;

  return new Hono().get('/', async (c) =>
    c.json({
      project: {
        name: projectName,
        scanning: await scanningState(),
        stack: await scannerStack(),
      },
    }),
  );
}
