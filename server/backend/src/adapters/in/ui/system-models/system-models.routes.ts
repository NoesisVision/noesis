import { Hono } from 'hono';
import type { ScanSystemModelHandler } from '#backend/app/scanners/scan-system-model.port';
import type { FindNewestDependenciesHandler } from '#backend/app/system-model/find-newest-dependencies';
import type { FindNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';

export interface SystemModelsDeps {
  scanSystemModel: ScanSystemModelHandler;
  findNewestSystemModel: FindNewestSystemModelHandler;
  findNewestDependencies: FindNewestDependenciesHandler;
}

/**
 * Mounted at `/ui/system-models`. The page scans as an agent's
 * `scan_system_model` does, with the scanner the server was started with, and
 * reads the model scanned last, and what depends on what in it.
 */
export function createSystemModelsApp(deps: SystemModelsDeps) {
  const { scanSystemModel, findNewestSystemModel, findNewestDependencies } =
    deps;

  // Keep the chain unbroken so Hono can infer the route types for the RPC client.
  return new Hono()
    .get('/newest', async (c) => {
      return c.json({ systemModel: await findNewestSystemModel.handle() });
    })

    .get('/newest/dependencies', async (c) => {
      return c.json({ dependencies: await findNewestDependencies.handle() });
    })

    .post('/', async (c) => {
      return c.json({ systemModel: await scanSystemModel.handle() }, 201);
    });
}
