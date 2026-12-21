import type { Handler } from '#backend/app/handler';
import {
  type ProjectServers,
  type RecentProjects,
  type ServerStartedBy,
  servingOf,
  urlOf,
} from './projects';

export interface ListedProject {
  root: string;
  name: string;
  here: boolean;
  server: { url: string; startedBy: ServerStartedBy } | null;
  lastOpenedAt: string | null;
}

export type ListProjectsHandler = Handler<void, ListedProject[]>;

export function listProjectsHandler(
  here: string,
  recent: RecentProjects,
  servers: ProjectServers,
): ListProjectsHandler {
  return {
    async handle() {
      const [remembered, running] = await Promise.all([
        recent.list(),
        servers.running(),
      ]);
      const listed = new Map<string, ListedProject>();
      for (const { root, name, lastOpenedAt } of remembered)
        listed.set(root, {
          root,
          name,
          here: root === here,
          server: null,
          lastOpenedAt,
        });
      for (const root of new Set(running.map((server) => server.root))) {
        const server = servingOf(running, root);
        if (server === null) continue;
        const known = listed.get(server.root);
        listed.set(server.root, {
          root: server.root,
          name: known?.name ?? server.name,
          here: server.root === here,
          server: { url: urlOf(server), startedBy: server.startedBy },
          lastOpenedAt: known?.lastOpenedAt ?? null,
        });
      }
      return [...listed.values()].toSorted(byHereThenRecent);
    },
  };
}

function byHereThenRecent(a: ListedProject, b: ListedProject): number {
  if (a.here !== b.here) return a.here ? -1 : 1;
  return (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? '');
}
