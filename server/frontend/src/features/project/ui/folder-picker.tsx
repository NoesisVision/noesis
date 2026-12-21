import {
  IconArrowUp,
  IconFolder,
  IconGitBranch,
  IconSparkles,
} from '@tabler/icons-react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Loader } from '#/shared/design-system/loader.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import type { FolderKind } from '#backend/app/projects/projects.ts';
import { useFolderListing } from '../projects.api.ts';
import classes from './open-project-dialog.module.css';

const KIND_ICON = {
  noesis: IconSparkles,
  git: IconGitBranch,
  plain: IconFolder,
} as const;

const KIND_WORD: Record<FolderKind, string> = {
  noesis: 'Noesis project',
  git: 'Git checkout',
  plain: 'Folder',
};

export function FolderPicker({
  path,
  shown,
  onPick,
}: {
  path: string | null;
  shown: boolean;
  onPick: (path: string) => void;
}) {
  const { data: listing, isError, isFetching } = useFolderListing(path, shown);
  if (isError && listing === undefined) {
    return (
      <Text size="xs" c="dimmed" className={classes.picker}>
        This folder cannot be listed.
      </Text>
    );
  }
  if (listing === undefined) {
    return (
      <Box className={classes.picker}>
        <Loader size="xs" aria-label="Listing the folders" />
      </Box>
    );
  }
  const upLabel = 'Go up one folder';
  return (
    <Box className={classes.picker}>
      <Group gap={6} wrap="nowrap" className={classes.pickerHead}>
        <Tooltip label={upLabel}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={upLabel}
            disabled={listing.parent === null}
            onClick={() => listing.parent !== null && onPick(listing.parent)}
          >
            <IconArrowUp size={14} aria-hidden />
          </ActionIcon>
        </Tooltip>
        <Text size="xs" truncate="start" className={classes.pickerPath}>
          <bdi>{listing.path}</bdi>
        </Text>
        {isFetching && <Loader size={10} aria-hidden />}
      </Group>
      <ul className={classes.folders} aria-label={`Folders in ${listing.path}`}>
        {listing.folders.map((folder) => {
          const Icon = KIND_ICON[folder.kind];
          return (
            <li key={folder.path}>
              <UnstyledButton
                className={classes.folder}
                data-kind={folder.kind}
                onClick={() => onPick(folder.path)}
              >
                <Icon size={15} stroke={1.7} aria-hidden />
                <Text component="span" size="sm" truncate>
                  {folder.name}
                </Text>
                {folder.kind !== 'plain' && (
                  <Text component="span" size="xs" c="dimmed" ml="auto">
                    {KIND_WORD[folder.kind]}
                  </Text>
                )}
              </UnstyledButton>
            </li>
          );
        })}
        {listing.folders.length === 0 && (
          <li>
            <Text size="xs" c="dimmed" p="xs">
              No folders here.
            </Text>
          </li>
        )}
      </ul>
      {listing.more && (
        <Text size="xs" c="dimmed" pt={4}>
          Only the first folders are listed; type the rest of the path.
        </Text>
      )}
    </Box>
  );
}
