import {
  IconArrowUp,
  IconPaperclip,
  IconPlayerStopFilled,
  IconX,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { type KeyboardEvent, type ReactNode, useEffect, useState } from 'react';
import { useChangesWithEntries } from '#/features/changes/changes.api.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { FileButton } from '#/shared/design-system/file-button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { useOs } from '#/shared/design-system/hooks.ts';
import { Text } from '#/shared/design-system/text.tsx';
import { Textarea } from '#/shared/design-system/textarea.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import type { AgentAttachment } from '#backend/app/agent/agent-session.ts';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';
import { useAgentTask } from '../agent-place.ts';
import {
  useInterruptAgent,
  useSendAgentMessage,
  useUploadAgentFile,
} from '../agent.api.ts';
import { AgentIcon, taskPlaceholder, taskVerb } from '../agent.model.ts';
import classes from './agent-composer.module.css';

interface AgentComposerProps {
  layout: 'bar' | 'card';
  busy: boolean;
  disabled: boolean;
  trailing?: ReactNode;
}

export function AgentComposer({
  layout,
  busy,
  disabled,
  trailing,
}: AgentComposerProps) {
  const taskNow = useAgentTask();
  const task = taskNow();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!busy) void queryClient.invalidateQueries({ queryKey: ['project'] });
  }, [busy, queryClient]);
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<AgentAttachment[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const send = useSendAgentMessage();
  const interrupt = useInterruptAgent();
  const upload = useUploadAgentFile();
  const mac = ['macos', 'ios'].includes(useOs());
  const enter = mac ? 'Return' : 'Enter';

  const canSend = text.trim() !== '' && !disabled && !send.isPending;

  const submit = () => {
    if (!canSend) return;
    const sent = text.trim();
    send.mutate(
      { text: sent, attachments, task: taskNow() },
      {
        onSuccess: () => {
          setText((current) => (current.trim() === sent ? '' : current));
          setAttachments([]);
          setProblem(null);
        },
        onError: (error) => setProblem(error.message),
      },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit();
    }
  };

  const attach = async (files: File[]) => {
    const failed: string[] = [];
    for (const file of files) {
      try {
        const attachment = await upload.mutateAsync(file);
        setAttachments((all) => [...all, attachment]);
      } catch (error) {
        failed.push(error instanceof Error ? error.message : file.name);
      }
    }
    setProblem(failed.length === 0 ? null : failed.join(' '));
  };

  const detach = (path: string) =>
    setAttachments((all) => all.filter((a) => a.path !== path));

  const chips = attachments.length > 0 && (
    <Group gap={4}>
      {attachments.map((file) => (
        <Button
          key={file.path}
          size="compact-xs"
          variant="light"
          color="gray"
          radius="xl"
          leftSection={<IconPaperclip size={11} aria-hidden />}
          rightSection={<IconX size={11} aria-hidden />}
          onClick={() => detach(file.path)}
          aria-label={`Remove ${file.name}`}
        >
          {file.name}
        </Button>
      ))}
    </Group>
  );

  const field = (
    <Textarea
      className={classes.field}
      classNames={{ input: classes.field }}
      aria-label="Message to the agent"
      placeholder={
        disabled ? 'The agent is not available.' : taskPlaceholder(task)
      }
      value={text}
      onChange={(event) => setText(event.currentTarget.value)}
      onKeyDown={onKeyDown}
      disabled={disabled}
      autosize
      minRows={1}
      maxRows={layout === 'bar' ? 5 : 8}
      variant="unstyled"
    />
  );

  const buttons = (
    <>
      <FileButton
        onChange={(files) => void attach(files)}
        multiple
        disabled={disabled}
      >
        {(props) => (
          <Tooltip label="Attach files">
            <ActionIcon
              {...props}
              variant="subtle"
              color="gray"
              size="md"
              aria-label="Attach files"
              loading={upload.isPending}
            >
              <IconPaperclip size={16} aria-hidden />
            </ActionIcon>
          </Tooltip>
        )}
      </FileButton>
      {busy && (
        <Tooltip label="Stop the agent">
          <ActionIcon
            variant="light"
            color="red"
            size="md"
            aria-label="Stop the agent"
            onClick={() => interrupt.mutate()}
            loading={interrupt.isPending}
          >
            <IconPlayerStopFilled size={14} aria-hidden />
          </ActionIcon>
        </Tooltip>
      )}
      <Tooltip label={`Send (${enter}; Shift+${enter} for a new line)`}>
        <ActionIcon
          variant="filled"
          size="md"
          radius="xl"
          aria-label="Send"
          onClick={submit}
          disabled={!canSend}
          loading={send.isPending}
        >
          <IconArrowUp size={16} aria-hidden />
        </ActionIcon>
      </Tooltip>
    </>
  );

  const note = problem !== null && (
    <Text className={classes.problem} role="alert">
      {problem}
    </Text>
  );

  if (layout === 'bar') {
    return (
      <Box className={classes.line}>
        {(chips || note) && (
          <Group gap="sm" className={classes.above}>
            {chips}
            {note}
          </Group>
        )}
        <Group gap="sm" wrap="nowrap" align="flex-end">
          <TaskChip task={task} />
          <Box className={classes.box} data-layout="bar">
            {field}
          </Box>
          <Group gap={4} wrap="nowrap" className={classes.after}>
            {buttons}
            {trailing}
          </Group>
        </Group>
      </Box>
    );
  }

  return (
    <Box className={classes.composer}>
      <TaskChip task={task} />
      <Box className={classes.box}>
        {chips}
        {field}
        <Group justify="flex-end" gap={4}>
          {buttons}
        </Group>
      </Box>
      {note || (
        <Text className={classes.hint}>
          {enter} to send · Shift+{enter} for a new line
        </Text>
      )}
    </Box>
  );
}

function TaskChip({ task }: { task: AgentTask | undefined }) {
  const { changes } = useChangesWithEntries();
  if (task === undefined) {
    return (
      <Text className={classes.task} c="dimmed">
        Open a change to design in it, or ask about the project.
      </Text>
    );
  }
  const subject = subjectOf(task, changes);
  return (
    <Text className={classes.task} title={`${taskVerb(task)}: ${subject}`}>
      <AgentIcon size={12} stroke={1.8} aria-hidden />
      <span className={classes.taskVerb}>{taskVerb(task)}</span>
      <span className={classes.taskSubject}>{subject}</span>
    </Text>
  );
}

function subjectOf(
  task: AgentTask,
  changes: ReturnType<typeof useChangesWithEntries>['changes'],
): string {
  if (task.kind === 'setup') return 'this project';
  if (task.kind === 'views') return task.open?.name ?? 'Main';
  const change = changes.find((c) => c.id === task.change);
  return task.designDoc === undefined
    ? (change?.name ?? task.change)
    : (change?.entries.find((entry) => entry.id === task.designDoc)?.name ??
        task.designDoc);
}
