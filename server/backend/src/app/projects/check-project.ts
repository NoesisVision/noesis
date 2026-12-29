import { z } from 'zod';
import type { Handler } from '#backend/app/handler';
import {
  isOpenable,
  type ProjectFolder,
  type ProjectFolders,
} from './projects';

export const CheckProject = z.strictObject({
  path: z.string().trim().min(1).max(4096),
});
export type CheckProject = z.infer<typeof CheckProject>;

export type ProjectProblem = 'not_absolute' | 'not_a_folder' | 'not_a_project';

export type CheckedProject =
  | { ok: true; project: ProjectFolder }
  | { ok: false; problem: ProjectProblem };

export type CheckProjectHandler = Handler<CheckProject, CheckedProject>;

export function checkProjectHandler(
  folders: ProjectFolders,
): CheckProjectHandler {
  return {
    handle: ({ path }) => checkFolder(folders, path),
  };
}

export async function checkFolder(
  folders: ProjectFolders,
  path: string,
): Promise<CheckedProject> {
  if (!path.startsWith('/')) return { ok: false, problem: 'not_absolute' };
  const project = await folders.inspect(path);
  if (project === null) return { ok: false, problem: 'not_a_folder' };
  if (!isOpenable(project)) return { ok: false, problem: 'not_a_project' };
  return { ok: true, project };
}
