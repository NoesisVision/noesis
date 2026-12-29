import {
  IconArrowUp,
  IconPaperclip,
  IconPlayerStopFilled,
  IconX,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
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
import { useAgentPanel } from '../agent-panel-context.tsx';
import { useAgentTask } from '../agent-place.ts';
import {
  useInterruptAgent,
  useSendAgentMessage,
  useUploadAgentFile,
} from '../agent.api.ts';
import { AgentIcon, taskPlaceholder } from '../agent.model.ts';
import classes from './agent-composer.module.css';

interface AgentComposerProps {
  layout: 'dock' | 'side';
  busy: boolean;
  disabled: boolean;
  placeholder?: string;
  active?: boolean;
  trailing?: ReactNode;
  /** In the side panel: what sits beside the attach button, as the pickers. */
  tools?: ReactNode;
  /** In the side panel: what stands under the box in place of the key hint. */
  footer?: ReactNode;
}

export function AgentComposer({
  layout,
  busy,
  disabled,
  placeholder,
  active = true,
  trailing,
  tools,
  footer,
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
  const input = useRef<HTMLTextAreaElement>(null);
  const { focusRequest } = useAgentPanel();
  useEffect(() => {
    if (focusRequest > 0) input.current?.focus();
  }, [focusRequest]);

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
    if (event.key === 'Escape' && layout === 'dock') input.current?.blur();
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
      ref={input}
      classNames={{ input: classes.input }}
      aria-label="Message to the agent"
      placeholder={
        disabled
          ? 'The agent is not available.'
          : (placeholder ?? taskPlaceholder(task))
      }
      value={text}
      onChange={(event) => setText(event.currentTarget.value)}
      onKeyDown={onKeyDown}
      disabled={disabled}
      autosize
      minRows={1}
      maxRows={layout === 'dock' ? 5 : 8}
      variant="unstyled"
    />
  );

  const attachButton = (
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
            className={classes.more}
            aria-label="Attach files"
            loading={upload.isPending}
          >
            <IconPaperclip size={16} aria-hidden />
          </ActionIcon>
        </Tooltip>
      )}
    </FileButton>
  );

  const actions = (
    <>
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
          className={classes.more}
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

  if (layout === 'dock') {
    return (
      <Box className={classes.line} data-active={active || undefined}>
        {(chips || note) && (
          <Group gap="sm" className={classes.above}>
            {chips}
            {note}
          </Group>
        )}
        <Group gap={6} wrap="nowrap" align="center">
          <AgentIcon
            size={18}
            stroke={1.7}
            aria-hidden
            className={classes.mark}
          />
          <Box className={classes.field} data-layout="dock">
            {field}
          </Box>
          <Group gap={4} wrap="nowrap" className={classes.after}>
            {attachButton}
            {actions}
            {trailing}
          </Group>
        </Group>
      </Box>
    );
  }

  return (
    <Box className={classes.composer}>
      <Box className={classes.box}>
        {chips}
        {field}
        <Group justify="space-between" gap={4} wrap="nowrap">
          <Group gap={2} wrap="nowrap" miw={0}>
            {attachButton}
            {tools}
          </Group>
          <Group gap={4} wrap="nowrap">
            {actions}
          </Group>
        </Group>
      </Box>
      {note || footer || (
        <Text className={classes.hint}>
          {enter} to send · Shift+{enter} for a new line
        </Text>
      )}
    </Box>
  );
}
