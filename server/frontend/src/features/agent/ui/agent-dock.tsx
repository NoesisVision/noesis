import {
  IconLayoutSidebarRight,
  IconListDetails,
  IconX,
} from '@tabler/icons-react';
import { type FocusEvent, type ReactNode, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import { useAgentPanel } from '../agent-panel-context.tsx';
import { AgentIcon, announcementOf } from '../agent.model.ts';
import { useDockPopups } from '../use-dock-popups.ts';
import { AgentComposer } from './agent-composer.tsx';
import { AgentStatusDot } from './agent-conversation.tsx';
import { AgentEntryView, TranscriptItemView } from './agent-entry.tsx';
import classes from './agent-surface.module.css';

const TO_SIDE = 'Move the chat to the side panel';

export function AgentDock({ session }: { session: AgentSession | undefined }) {
  const { showSide, engage } = useAgentPanel();
  const { summary, closeSummary, popups, dismiss, onHoverChange } =
    useDockPopups(session);
  const [focused, setFocused] = useState(false);
  const status = session?.status ?? 'starting';
  const unavailable = status === 'failed' || status === 'stopped';
  const active = focused;
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  return (
    <Box
      component="section"
      aria-label="Agent"
      className={classes.dock}
      data-active={active || undefined}
      onFocus={() => {
        setFocused(true);
        engage();
      }}
      onBlur={onBlur}
    >
      <VisuallyHidden component="output">
        {announcementOf(session?.entries ?? [])}
      </VisuallyHidden>
      <Box
        className={classes.stack}
        tabIndex={-1}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        {status === 'failed' && session?.hint && (
          <Alert variant="light" color="red" radius="lg" role="alert">
            <Text size="sm">{session.hint}</Text>
          </Alert>
        )}
        {summary !== null && (
          <Box className={classes.popup} data-tone="summary">
            <Group gap="xs" wrap="nowrap" className={classes.summaryHead}>
              <IconListDetails size={16} aria-hidden className={classes.icon} />
              <Text fw={600} size="sm" className={classes.grow}>
                Summary
              </Text>
              <CloseButton label="Close the summary" onClick={closeSummary} />
            </Group>
            <Box className={classes.body}>
              <AgentEntryView entry={summary} />
            </Box>
          </Box>
        )}
        {popups.map(({ item, tone, fading }) => (
          <Popup
            key={item.id}
            tone={tone}
            fading={fading}
            onDismiss={() => dismiss(item.id)}
            onOpen={showSide}
          >
            <TranscriptItemView item={item} />
          </Popup>
        ))}
      </Box>
      <Box className={classes.bar}>
        <AgentComposer
          layout="dock"
          active={active}
          busy={status === 'working'}
          disabled={session === undefined || unavailable}
          placeholder="Ask the agent…"
          trailing={
            <>
              <AgentStatusDot status={status} />
              <Tooltip label={TO_SIDE}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="md"
                  aria-label={TO_SIDE}
                  // Pressed while the bar is shrunk, focusing would widen it
                  // and move this button from under the pointer before the
                  // click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={showSide}
                >
                  <IconLayoutSidebarRight size={16} stroke={1.7} aria-hidden />
                </ActionIcon>
              </Tooltip>
            </>
          }
        />
      </Box>
    </Box>
  );
}

function Popup({
  tone,
  fading,
  onDismiss,
  onOpen,
  children,
}: {
  tone: string;
  fading: boolean;
  onDismiss: () => void;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <Group
      gap="sm"
      wrap="nowrap"
      align="flex-start"
      className={classes.popup}
      data-tone={tone}
      data-fading={fading || undefined}
    >
      <AgentIcon size={18} stroke={1.7} aria-hidden className={classes.icon} />
      <Box className={classes.grow}>
        <Box className={classes.body}>{children}</Box>
        <Button variant="subtle" size="compact-xs" onClick={onOpen} mt={6}>
          Open conversation
        </Button>
      </Box>
      <CloseButton label="Dismiss" onClick={onDismiss} />
    </Group>
  );
}

function CloseButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="md"
        aria-label={label}
        onClick={onClick}
      >
        <IconX size={16} aria-hidden />
      </ActionIcon>
    </Tooltip>
  );
}
