import { IconAlertTriangle, IconFolderOpen } from '@tabler/icons-react';
import { useId, useState } from 'react';
import { describeFailure } from '#/shared/api/failure.ts';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Checkbox } from '#/shared/design-system/checkbox.tsx';
import { Collapse } from '#/shared/design-system/collapse.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { useDebouncedValue } from '#/shared/design-system/hooks.ts';
import { Stack } from '#/shared/design-system/stack.tsx';
import { TextInput } from '#/shared/design-system/text-input.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  ModalBody,
  ModalFooter,
  ModalFrame,
} from '#/shared/ui/modal-frame.tsx';
import type { ProjectFolder } from '#backend/app/projects/projects.ts';
import { pendingTab } from '../pending-tab.ts';
import {
  folderProblem,
  openedUrl,
  problemInWords,
  stackToSetUp,
} from '../project.model.ts';
import { useCheckedProject, useOpenProject } from '../projects.api.ts';
import { FolderPicker } from './folder-picker.tsx';

const CHECK_AFTER_MS = 300;

const STACK_NAMES = { java: 'Java', dotnet: '.NET' } as const;

export function OpenProjectDialog({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) {
  return (
    <ModalFrame
      opened={opened}
      onClose={onClose}
      icon={<IconFolderOpen size={22} aria-hidden />}
      title="Open another project"
    >
      {opened && <OpenProjectForm onClose={onClose} />}
    </ModalFrame>
  );
}

function OpenProjectForm({ onClose }: { onClose: () => void }) {
  const [path, setPath] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [setUp, setSetUp] = useState(true);
  const [tried, setTried] = useState<string | null>(null);
  const [checkedPath] = useDebouncedValue(path.trim(), CHECK_AFTER_MS);
  const { data: checked } = useCheckedProject(checkedPath);
  const open = useOpenProject();
  const picker = useId();

  const current = checkedPath === path.trim() ? checked : undefined;
  const project = current?.ok === true ? current.project : null;
  const setup = project === null ? null : stackToSetUp(project);
  const opening = setup !== null && setUp ? setup : null;
  const problem = folderProblem(path.trim(), tried, current);

  const submit = () => {
    setTried(path.trim());
    if (project === null) return;
    const tab = pendingTab();
    open.mutate(project.root, {
      onSuccess: (result) => {
        if (!result.ok || result.here) tab.drop();
        if (!result.ok) return;
        if (!result.here) tab.show(openedUrl(result.url, opening));
        onClose();
      },
      onError: () => tab.drop(),
    });
  };
  const refused = open.data?.ok === false ? open.data.problem : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <ModalBody>
        <Stack gap="lg">
          <Stack gap={6}>
            <Group gap="xs" align="end" wrap="nowrap">
              <TextInput
                label="Folder"
                placeholder="/Users/me/code/payments"
                value={path}
                onChange={(event) => setPath(event.currentTarget.value)}
                error={problem ?? undefined}
                style={{ flex: 1 }}
                data-autofocus
                spellCheck={false}
                autoComplete="off"
              />
              <Button
                variant="default"
                aria-expanded={browsing}
                aria-controls={picker}
                onClick={() => setBrowsing((shown) => !shown)}
                style={{ alignSelf: problem === null ? 'end' : 'center' }}
              >
                Browse…
              </Button>
            </Group>
            <Collapse id={picker} expanded={browsing}>
              <FolderPicker
                path={path.trim() === '' ? null : path.trim()}
                shown={browsing}
                onPick={setPath}
              />
            </Collapse>
          </Stack>
          {project !== null && (
            <Scanning project={project} setUp={setUp} onSetUp={setSetUp} />
          )}
          {refused !== null && (
            <Alert color="red" variant="light">
              {problemInWords(refused)}
            </Alert>
          )}
          {open.isError && (
            <Alert color="red" variant="light">
              {describeFailure(open.error).description}
            </Alert>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter note={noteOf(project, path, problem)}>
        <Button variant="default" onClick={onClose} disabled={open.isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={path.trim() === ''}
          loading={open.isPending}
        >
          {opening === null ? 'Open' : 'Open and set up'}
        </Button>
      </ModalFooter>
    </form>
  );
}

function Scanning({
  project,
  setUp,
  onSetUp,
}: {
  project: ProjectFolder;
  setUp: boolean;
  onSetUp: (setUp: boolean) => void;
}) {
  if (project.scanning === 'ready') {
    return (
      <Text size="sm" c="dimmed">
        {project.name} is set up for scanning.
      </Text>
    );
  }
  const what =
    project.scanning === 'invalid'
      ? 'Its scanning settings cannot be read.'
      : 'Scanning is not set up in it yet, so it will have no system model.';
  return (
    <Alert
      variant="light"
      color="orange"
      icon={<IconAlertTriangle size={18} aria-hidden />}
    >
      <Stack gap="xs">
        <Text size="sm">{what}</Text>
        {project.stack === null ? (
          <Text size="sm">
            Noesis cannot tell what it is built with. Ask the agent there to set
            scanning up.
          </Text>
        ) : (
          <Checkbox
            checked={setUp}
            onChange={(event) => onSetUp(event.currentTarget.checked)}
            label={`Set up ${STACK_NAMES[project.stack]} scanning when it opens`}
            description="The agent asks before it changes the build."
          />
        )}
      </Stack>
    </Alert>
  );
}

function noteOf(
  project: ProjectFolder | null,
  path: string,
  problem: string | null,
): string {
  if (path.trim() === '') return 'A folder is required.';
  if (problem !== null) return 'Choose a Git checkout.';
  if (project === null) return 'Ready to open.';
  return 'Ready to open in a new tab.';
}
