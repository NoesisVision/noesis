import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconLayoutBottombar,
  IconPictureInPicture,
} from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Badge } from '#/shared/design-system/badge.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Code } from '#/shared/design-system/code.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { useClipboard } from '#/shared/design-system/hooks.ts';
import { Loader } from '#/shared/design-system/loader.tsx';
import { ScrollArea } from '#/shared/design-system/scroll-area.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import { type AgentPlacement, useAgentPanel } from '../agent-panel-context.tsx';
import {
  AGENT_STATUS_META,
  AgentIcon,
  announcementOf,
} from '../agent.model.ts';
import { AgentEntryView } from './agent-entry.tsx';
import classes from './agent-surface.module.css';

const PLACEMENTS: {
  value: AgentPlacement;
  label: string;
  icon: typeof IconLayoutBottombar;
}[] = [
  {
    value: 'bar',
    label: 'Dock at the foot of the page',
    icon: IconLayoutBottombar,
  },
  { value: 'card', label: 'Float as a card', icon: IconPictureInPicture },
];

export function AgentStatusBadge({
  status,
  live = true,
}: {
  status: AgentSession['status'];
  live?: boolean;
}) {
  const meta = AGENT_STATUS_META[status];
  return (
    <Badge
      variant="light"
      color={meta.color}
      size="sm"
      aria-live={live ? 'polite' : 'off'}
      leftSection={
        meta.busy ? <Loader size={8} color={meta.color} /> : undefined
      }
    >
      {meta.label}
    </Badge>
  );
}

export function AgentConversationHeader({
  status,
  foldLabel,
}: {
  status: AgentSession['status'];
  foldLabel: string;
}) {
  const { placement, setPlacement, close } = useAgentPanel();
  return (
    <Group justify="space-between" wrap="nowrap" className={classes.header}>
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon variant="light" size="md" radius="md" aria-hidden>
          <AgentIcon size={18} stroke={1.7} />
        </ThemeIcon>
        <Title order={2} className={classes.title}>
          Agent
        </Title>
        <AgentStatusBadge status={status} />
      </Group>
      <Group gap={2} wrap="nowrap">
        {PLACEMENTS.map((option) => (
          <Tooltip key={option.value} label={option.label}>
            <ActionIcon
              variant={placement === option.value ? 'light' : 'subtle'}
              color="gray"
              size="md"
              aria-label={option.label}
              aria-pressed={placement === option.value}
              onClick={() => setPlacement(option.value)}
            >
              <option.icon size={16} stroke={1.7} aria-hidden />
            </ActionIcon>
          </Tooltip>
        ))}
        <Tooltip label={foldLabel}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="md"
            aria-label={foldLabel}
            onClick={close}
          >
            <IconChevronDown size={16} aria-hidden />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Group>
  );
}

function ModeNote({ session }: { session: AgentSession }) {
  if (session.mode === 'joining') {
    return (
      <Group gap="xs" wrap="nowrap">
        <Loader size={12} aria-hidden />
        <Text component="output" size="xs" c="dimmed">
          Looking for the Claude Code session in your terminal…
        </Text>
      </Group>
    );
  }
  if (session.mode === 'joined') {
    return (
      <Alert
        variant="light"
        color="teal"
        radius="md"
        p="sm"
        role="presentation"
      >
        <Text component="output" size="xs">
          Joined the Claude Code session in your terminal.
        </Text>
      </Alert>
    );
  }
  if (session.joinCommand === null) return null;
  return <JoinCommand command={session.joinCommand} />;
}

function JoinCommand({ command }: { command: string }) {
  const clipboard = useClipboard({ timeout: 1500 });
  const label = clipboard.copied ? 'Copied' : 'Copy the command';
  return (
    <Alert variant="light" color="gray" radius="md" p="sm" role="presentation">
      <Text component="output" size="xs" mb={6} display="block">
        The Claude Code session in your terminal did not answer, so this page
        works with a session of its own. To work together with the terminal,
        start Claude Code there with the Noesis channel:
      </Text>
      <Group gap={6} wrap="nowrap" align="flex-start">
        <Code className={classes.command}>{command}</Code>
        <Tooltip label={label}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={label}
            onClick={() => clipboard.copy(command)}
          >
            {clipboard.copied ? (
              <IconCheck size={14} aria-hidden />
            ) : (
              <IconCopy size={14} aria-hidden />
            )}
          </ActionIcon>
        </Tooltip>
      </Group>
    </Alert>
  );
}

export function AgentTranscript({
  session,
}: {
  session: AgentSession | undefined;
}) {
  const end = useRef<HTMLDivElement>(null);
  const entries = session?.entries ?? [];
  const last = entries.at(-1);
  const lastText = last?.kind === 'assistant' ? last.text : undefined;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [entries.length, lastText]);

  return (
    <ScrollArea className={classes.transcript} type="hover">
      <VisuallyHidden component="output">
        {announcementOf(entries)}
      </VisuallyHidden>
      <Box className={classes.entries} role="log" aria-live="off">
        {session?.hint && (
          <Alert
            variant="light"
            color={session.status === 'failed' ? 'red' : 'gray'}
            radius="md"
            p="sm"
            role={session.status === 'failed' ? 'alert' : 'status'}
          >
            <Text size="xs">{session.hint}</Text>
          </Alert>
        )}
        {session !== undefined && <ModeNote session={session} />}
        {entries.length === 0 && session?.status !== 'failed' && (
          <Text size="sm" c="dimmed" py="md">
            {session?.mode === 'joined'
              ? 'Your words go to the Claude Code session in your terminal, and what it does through Noesis shows here.'
              : 'Claude Code, running beside this page with the Noesis plugin. On a change, your words design a document into it; on a design document, they revise it.'}
          </Text>
        )}
        {entries.map((entry) => (
          <AgentEntryView key={entry.id} entry={entry} />
        ))}
        <div ref={end} />
      </Box>
    </ScrollArea>
  );
}
