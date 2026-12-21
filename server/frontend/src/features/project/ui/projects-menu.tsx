import {
  IconCheck,
  IconChevronDown,
  IconFolderOpen,
  IconPointFilled,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Group } from '#/shared/design-system/group.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import type { ListedProject } from '#backend/app/projects/list-projects.ts';
import type { ServerStartedBy } from '#backend/app/projects/projects.ts';
import { pendingTab } from '../pending-tab.ts';
import { listedProjects, useOpenProject } from '../projects.api.ts';
import { OpenProjectDialog } from './open-project-dialog.tsx';
import classes from './projects-menu.module.css';

const STARTED_BY_WORDS: Record<ServerStartedBy, string> = {
  'claude-code': 'Open in Claude Code',
  terminal: 'Open in a terminal',
  launcher: 'Open',
};

export function ProjectsMenu({ name }: { name: string }) {
  const [menuOpened, setMenuOpened] = useState(false);
  const [dialogOpened, setDialogOpened] = useState(false);
  const { data: projects = [] } = useQuery({
    ...listedProjects,
    enabled: menuOpened,
  });
  const open = useOpenProject();

  const openProject = (project: ListedProject) => {
    if (project.here) return;
    if (project.server !== null) {
      window.open(project.server.url, '_blank');
      return;
    }
    const tab = pendingTab();
    open.mutate(project.root, {
      onSuccess: (result) => {
        if (result.ok) tab.show(result.url);
        else tab.drop();
      },
      onError: () => tab.drop(),
    });
  };

  return (
    <>
      <Menu
        position="bottom-start"
        shadow="md"
        width={320}
        opened={menuOpened}
        onChange={setMenuOpened}
      >
        <Menu.Target>
          <UnstyledButton
            className={classes.target}
            aria-label={`Project ${name}: switch projects`}
          >
            <Text component="span" fw={300} truncate className={classes.name}>
              {name}
            </Text>
            <IconChevronDown size={14} stroke={1.7} aria-hidden />
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>Projects</Menu.Label>
          {projects.map((project) => (
            <Menu.Item
              key={project.root}
              classNames={{ itemLabel: classes.label }}
              onClick={() => openProject(project)}
              rightSection={
                project.here ? <IconCheck size={14} aria-hidden /> : null
              }
              aria-current={project.here || undefined}
            >
              <Group gap={6} wrap="nowrap">
                <Text component="span" size="sm" truncate>
                  {project.name}
                </Text>
                {project.server !== null && !project.here && (
                  <Text component="span" size="xs" className={classes.running}>
                    <IconPointFilled size={10} aria-hidden />
                    {STARTED_BY_WORDS[project.server.startedBy]}
                  </Text>
                )}
              </Group>
              <Text size="xs" c="dimmed" truncate="start">
                <bdi>{project.root}</bdi>
              </Text>
            </Menu.Item>
          ))}
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconFolderOpen size={16} aria-hidden />}
            onClick={() => setDialogOpened(true)}
          >
            Open another project…
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <OpenProjectDialog
        opened={dialogOpened}
        onClose={() => setDialogOpened(false)}
      />
    </>
  );
}
