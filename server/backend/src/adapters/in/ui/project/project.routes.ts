import { Hono } from 'hono';
import type { ScanningState } from '#backend/app/scanners/scanner-setup';

export interface ProjectDeps {
  projectName: string;
  scanningState: () => Promise<ScanningState>;
}

export function createProjectApp(deps: ProjectDeps) {
  const { projectName, scanningState } = deps;

  return new Hono().get('/', async (c) =>
    c.json({
      project: { name: projectName, scanning: await scanningState() },
    }),
  );
}
