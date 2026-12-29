import type {
  FolderListing,
  ProjectFolder,
  RecentProject,
  RunningServer,
} from '#backend/app/projects/projects';
import type { LauncherServices } from '#backend/boot/services';

export interface FakeLauncher extends LauncherServices {
  folders: {
    inspect(path: string): Promise<ProjectFolder | null>;
    list(path: string | null): Promise<FolderListing | null>;
  };
  known: Map<string, ProjectFolder>;
  listings: Map<string, FolderListing>;
  serving: RunningServer[];
  started: string[];
  remembered: RecentProject[];
  tabs: number;
}

export function fakeLauncher(): FakeLauncher {
  const fake: FakeLauncher = {
    known: new Map(),
    listings: new Map(),
    serving: [],
    started: [],
    remembered: [],
    tabs: 0,
    folders: {
      inspect: (path) => Promise.resolve(fake.known.get(path) ?? null),
      list: (path) =>
        Promise.resolve(fake.listings.get(path ?? '/home/me') ?? null),
    },
    servers: {
      running: () => Promise.resolve(fake.serving),
      start: async (root) => {
        fake.started.push(root);
        await Bun.sleep(5);
        const server: RunningServer = {
          root,
          name: root.split('/').at(-1) ?? root,
          port: 4100 + fake.started.length,
          pid: 9000 + fake.started.length,
          startedBy: 'launcher',
          startedAt: '2026-12-21T10:00:00.000Z',
        };
        fake.serving.push(server);
        return server;
      },
    },
    recent: {
      list: () => Promise.resolve(fake.remembered),
      remember: ({ root, name }) => {
        fake.remembered = [
          { root, name, lastOpenedAt: '2026-12-21T10:00:00.000Z' },
          ...fake.remembered.filter((each) => each.root !== root),
        ];
        return Promise.resolve();
      },
    },
    tabOpened: () => {
      fake.tabs += 1;
      return () => {
        fake.tabs -= 1;
      };
    },
  };
  return fake;
}
