import { Hono } from 'hono';
import {
  CheckProject,
  type CheckProjectHandler,
} from '#backend/app/projects/check-project';
import {
  ListFolders,
  type ListFoldersHandler,
} from '#backend/app/projects/list-folders';
import type { ListProjectsHandler } from '#backend/app/projects/list-projects';
import {
  OpenProject,
  type OpenProjectHandler,
} from '#backend/app/projects/open-project';
import { jsonBody } from '../json-body';

export interface ProjectsDeps {
  listProjects: ListProjectsHandler;
  checkProject: CheckProjectHandler;
  listFolders: ListFoldersHandler;
  openProject: OpenProjectHandler;
}

export function createProjectsApp(deps: ProjectsDeps) {
  const { listProjects, checkProject, listFolders, openProject } = deps;

  return new Hono()
    .get('/', async (c) => c.json({ projects: await listProjects.handle() }))

    .post('/check', jsonBody(CheckProject), async (c) =>
      c.json({ checked: await checkProject.handle(c.req.valid('json')) }),
    )

    .post('/folders', jsonBody(ListFolders), async (c) => {
      const listing = await listFolders.handle(c.req.valid('json'));
      if (listing === null) return c.json({ error: 'No such folder.' }, 404);
      return c.json({ listing });
    })

    .post('/open', jsonBody(OpenProject), async (c) =>
      c.json({ opened: await openProject.handle(c.req.valid('json')) }),
    );
}
