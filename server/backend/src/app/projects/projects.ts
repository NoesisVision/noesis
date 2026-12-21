import { z } from 'zod';
import {
  ScannerStack,
  ScanningState,
} from '#backend/app/scanners/scanner-setup';

export const ServerStartedBy = z.enum(['claude-code', 'terminal', 'launcher']);
export type ServerStartedBy = z.infer<typeof ServerStartedBy>;

export const RunningServer = z.object({
  root: z.string().min(1),
  name: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  pid: z.number().int().min(1),
  startedBy: ServerStartedBy,
  startedAt: z.iso.datetime(),
});
export type RunningServer = z.infer<typeof RunningServer>;

export const RecentProject = z.object({
  root: z.string().min(1),
  name: z.string().min(1),
  lastOpenedAt: z.iso.datetime(),
});
export type RecentProject = z.infer<typeof RecentProject>;

export const ProjectFolder = z.object({
  root: z.string(),
  name: z.string(),
  gitCheckout: z.boolean(),
  hasNoesis: z.boolean(),
  scanning: ScanningState,
  stack: ScannerStack.nullable(),
});
export type ProjectFolder = z.infer<typeof ProjectFolder>;

export const FolderKind = z.enum(['noesis', 'git', 'plain']);
export type FolderKind = z.infer<typeof FolderKind>;

export interface FolderEntry {
  name: string;
  path: string;
  kind: FolderKind;
}

export interface FolderListing {
  path: string;
  parent: string | null;
  folders: FolderEntry[];
  more: boolean;
}

export interface ProjectFolders {
  inspect(path: string): Promise<ProjectFolder | null>;
  list(path: string | null): Promise<FolderListing | null>;
}

export interface ProjectServers {
  running(): Promise<RunningServer[]>;
  start(root: string): Promise<RunningServer | null>;
}

export interface RecentProjects {
  list(): Promise<RecentProject[]>;
  remember(project: { root: string; name: string }): Promise<void>;
}

export const isOpenable = (folder: ProjectFolder): boolean =>
  folder.gitCheckout || folder.hasNoesis;

export const urlOf = (server: RunningServer): string =>
  `http://localhost:${server.port}/`;

export function servingOf(
  running: readonly RunningServer[],
  root: string,
): RunningServer | null {
  const serving = running.filter((server) => server.root === root);
  return (
    serving.find((server) => server.startedBy !== 'claude-code') ??
    serving[0] ??
    null
  );
}
