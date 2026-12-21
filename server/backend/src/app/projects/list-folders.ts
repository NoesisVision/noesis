import { z } from 'zod';
import type { Handler } from '#backend/app/handler';
import type { FolderListing, ProjectFolders } from './projects';

export const ListFolders = z.strictObject({
  path: z.string().trim().min(1).max(4096).startsWith('/').optional(),
});
export type ListFolders = z.infer<typeof ListFolders>;

export type ListFoldersHandler = Handler<ListFolders, FolderListing | null>;

export function listFoldersHandler(
  folders: ProjectFolders,
): ListFoldersHandler {
  return {
    handle: ({ path }) => folders.list(path ?? null),
  };
}
