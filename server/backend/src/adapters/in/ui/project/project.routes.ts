import { Hono } from 'hono';

export interface ProjectDeps {
  projectName: string;
}

export function createProjectApp(deps: ProjectDeps) {
  const { projectName } = deps;

  return new Hono().get('/', (c) => c.json({ project: { name: projectName } }));
}
