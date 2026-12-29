import { IconCheck, IconCopy } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Code } from '#/shared/design-system/code.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { useClipboard } from '#/shared/design-system/hooks.ts';
import { Loader } from '#/shared/design-system/loader.tsx';
import { ScrollArea } from '#/shared/design-system/scroll-area.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import {
  AGENT_STATUS_META,
  announcementOf,
  groupTools,
} from '../agent.model.ts';
import { TranscriptItemView } from './agent-entry.tsx';
import classes from './agent-surface.module.css';

export function AgentStatusDot({ status }: { status: AgentSession['status'] }) {
  const meta = AGENT_STATUS_META[status];
  return (
    <Tooltip label={meta.label}>
      <Box
        component="span"
        className={classes.dot}
        data-busy={meta.busy || undefined}
        style={{ '--dot-color': `var(--mantine-color-${meta.color}-6)` }}
        aria-live="polite"
      >
        <VisuallyHidden>{meta.label}</VisuallyHidden>
      </Box>
    </Tooltip>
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
        {groupTools(entries).map((item) => (
          <TranscriptItemView key={item.id} item={item} />
        ))}
        <div ref={end} />
      </Box>
    </ScrollArea>
  );
}
