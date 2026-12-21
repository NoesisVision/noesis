import type { Handler } from '#backend/app/handler';
import {
  CheckProject,
  checkFolder,
  type ProjectProblem,
} from './check-project';
import {
  type ProjectFolders,
  type ProjectServers,
  type RecentProjects,
  type RunningServer,
  servingOf,
  urlOf,
} from './projects';

export const OpenProject = CheckProject;
export type OpenProject = CheckProject;

type OpenedProject =
  | { ok: true; url: string; here: boolean }
  | { ok: false; problem: ProjectProblem | 'did_not_start' };

export type OpenProjectHandler = Handler<OpenProject, OpenedProject>;

export function openProjectHandler(
  here: string,
  folders: ProjectFolders,
  servers: ProjectServers,
  recent: RecentProjects,
): OpenProjectHandler {
  const starting = new Map<string, Promise<RunningServer | null>>();
  const startOnce = (root: string): Promise<RunningServer | null> => {
    const started =
      starting.get(root) ??
      servers.start(root).finally(() => starting.delete(root));
    starting.set(root, started);
    return started;
  };
  return {
    async handle({ path }) {
      const checked = await checkFolder(folders, path);
      if (!checked.ok) return checked;
      const { root, name } = checked.project;
      await recent.remember({ root, name });
      const running = servingOf(await servers.running(), root);
      const server = running ?? (await startOnce(root));
      if (server === null) return { ok: false, problem: 'did_not_start' };
      return { ok: true, url: urlOf(server), here: root === here };
    },
  };
}
