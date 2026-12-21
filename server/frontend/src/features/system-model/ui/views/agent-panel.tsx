import {
  IconArrowUp,
  IconBinoculars,
  IconPlayerStopFilled,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Loader } from '#/shared/design-system/loader.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import {
  type ChatCard,
  type ChatMessage,
  FAILURES,
} from '../../view-agent-chat.ts';
import classes from './agent-panel.module.css';

export const AGENT_FIELD = 'view-agent-message';

const TRIES = [
  'Create a view with only repositories',
  'Show me the most connected building block and what it depends on',
  'Make a view of the main entry points and what they call',
];

const NAMED = 5;

export function AgentPanel({
  isOpen,
  messages,
  working,
  about,
  draft,
  onDraft,
  onSend,
  onStop,
  onUndo,
  onConfirmMany,
  onOpenView,
  exists,
  onClose,
}: {
  isOpen: boolean;
  messages: readonly ChatMessage[];
  working: string | null;
  about: string;
  draft: string;
  onDraft: (draft: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onUndo: (id: number) => void;
  onConfirmMany: (elements: number) => void;
  onOpenView: (id: string) => void;
  exists: (id: string) => boolean;
  onClose: () => void;
}) {
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      log.current?.scrollTo({ top: log.current.scrollHeight }),
    );
    return () => cancelAnimationFrame(frame);
  }, [messages, working, isOpen]);
  const send = (text: string) => {
    if (text.trim() === '' || working !== null) return;
    onSend(text.trim());
    field.current?.focus();
  };
  return (
    <Box
      component="aside"
      className={classes.agent}
      aria-label="Agent"
      data-open={isOpen || undefined}
      inert={!isOpen}
    >
      <Box className={classes.agentIn}>
        <Group className={classes.agentHead} gap={10} wrap="nowrap">
          <IconSparkles size={18} stroke={1.7} aria-hidden />
          <Text component="h2" fw={700} fz="md" flex={1}>
            Agent
          </Text>
          <ActionIcon
            variant="subtle"
            color="gray"
            size={34}
            aria-label="Close the agent"
            onClick={onClose}
          >
            <IconX size={18} stroke={1.7} aria-hidden />
          </ActionIcon>
        </Group>
        <Box ref={log} className={classes.log} role="log" aria-live="polite">
          <Box className={classes.said}>
            <Text className={classes.text}>
              Tell me which part of the model you want to see and I’ll make a
              view for it.
            </Text>
            {messages.length === 0 && (
              <Box className={classes.tries}>
                {TRIES.map((each) => (
                  <UnstyledButton key={each} onClick={() => send(each)}>
                    {each}
                  </UnstyledButton>
                ))}
              </Box>
            )}
          </Box>
          {messages.map((message, at) => (
            <Message
              key={message.id}
              message={message}
              isWorking={working !== null}
              isLast={at === messages.length - 1}
              exists={exists}
              onOpenView={onOpenView}
              onUndo={onUndo}
              onConfirmMany={onConfirmMany}
            />
          ))}
          {working !== null && (
            <Group gap={8}>
              <Loader size={14} />
              <Text fz="sm" c="var(--noesis-secondary-text)">
                {working}
              </Text>
            </Group>
          )}
        </Box>
        <form
          className={classes.compose}
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          <Text fz="xs" c="var(--noesis-secondary-text)" truncate>
            {`Looking at: ${about}`}
          </Text>
          <Box className={classes.field}>
            <textarea
              ref={field}
              id={AGENT_FIELD}
              aria-label="Message to the agent"
              placeholder="What should a view show?"
              rows={2}
              maxLength={4000}
              value={draft}
              onChange={(event) => onDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey) return;
                if (event.nativeEvent.isComposing) return;
                event.preventDefault();
                send(draft);
              }}
            />
            {working === null ? (
              <ActionIcon
                type="submit"
                size={34}
                radius={10}
                variant="filled"
                aria-label="Send"
                disabled={draft.trim() === ''}
              >
                <IconArrowUp size={18} stroke={2} aria-hidden />
              </ActionIcon>
            ) : (
              <ActionIcon
                size={34}
                radius={10}
                variant="light"
                aria-label="Stop the agent"
                onClick={onStop}
              >
                <IconPlayerStopFilled size={16} aria-hidden />
              </ActionIcon>
            )}
          </Box>
          <Text fz="xs" c="var(--noesis-secondary-text)">
            Runs your own Claude Code and counts toward its usage.
          </Text>
        </form>
      </Box>
    </Box>
  );
}

function Message({
  message,
  isWorking,
  isLast,
  exists,
  onOpenView,
  onUndo,
  onConfirmMany,
}: {
  message: ChatMessage;
  isWorking: boolean;
  isLast: boolean;
  exists: (id: string) => boolean;
  onOpenView: (id: string) => void;
  onUndo: (id: number) => void;
  onConfirmMany: (elements: number) => void;
}) {
  const { id, from, text, cards, undoes, asksMany, failure } = message;
  const isUndone = undoes === 'done';
  return (
    <Box className={classes.said} data-from={from}>
      {text !== '' && <Text className={classes.text}>{text}</Text>}
      {cards.map((card, at) => (
        <Card
          key={`${card.view}${at}`}
          card={card}
          isUndone={isUndone}
          onOpen={
            !isUndone && exists(card.view)
              ? () => onOpenView(card.view)
              : undefined
          }
        />
      ))}
      {failure !== null && (
        <Text className={classes.failure} role="alert">
          {FAILURES[failure]}
        </Text>
      )}
      {asksMany !== null && isLast && !isWorking && (
        <Group>
          <Button
            size="xs"
            variant="light"
            onClick={() => onConfirmMany(asksMany)}
          >
            {`Add ${asksMany} anyway`}
          </Button>
        </Group>
      )}
      {undoes === 'last' && !isWorking && (
        <Button
          size="xs"
          variant="subtle"
          color="gray"
          onClick={() => onUndo(id)}
        >
          Undo
        </Button>
      )}
      {isUndone && (
        <Text fz="xs" c="var(--noesis-secondary-text)">
          Undone
        </Text>
      )}
    </Box>
  );
}

const DOES = {
  created: 'New view',
  added: 'Added',
  removed: 'Taken out',
} as const;

function Card({
  card: { name, does, elements, named },
  isUndone,
  onOpen,
}: {
  card: ChatCard;
  isUndone: boolean;
  onOpen: (() => void) | undefined;
}) {
  const more = named.length - NAMED;
  return (
    <Box className={classes.card} data-undone={isUndone || undefined}>
      <Group gap={8} wrap="nowrap">
        <IconBinoculars size={18} stroke={1.6} aria-hidden />
        <Text fw={600} fz="sm" truncate flex={1}>
          {name}
        </Text>
      </Group>
      <Text fz="xs" c="var(--noesis-secondary-text)">
        {`${DOES[does]} · ${elements} ${elements === 1 ? 'element' : 'elements'}`}
      </Text>
      <Box className={classes.found}>
        {named.slice(0, NAMED).map((each, at) => (
          <span key={`${each}${at}`}>{each}</span>
        ))}
        {more > 0 && <span>{`+${more} more`}</span>}
      </Box>
      {onOpen !== undefined && (
        <Group>
          <Button size="xs" variant="light" onClick={onOpen}>
            Open view
          </Button>
        </Group>
      )}
    </Box>
  );
}
