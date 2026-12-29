import { IconLayoutBottombar } from '@tabler/icons-react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { useAgentPanel } from '../agent-panel-context.tsx';
import { useAgentSession, useAgentUsage } from '../agent.api.ts';
import { AgentIcon } from '../agent.model.ts';
import { AgentComposer } from './agent-composer.tsx';
import { AgentStatusDot, AgentTranscript } from './agent-conversation.tsx';
import { AgentSettingsPickers } from './agent-settings-pickers.tsx';
import { AgentUsageMeter } from './agent-usage-meter.tsx';
import classes from './agent-surface.module.css';

const TO_BAR = 'Move the chat to the bottom bar';

export function AgentSide() {
  const { showBar, placement, shown } = useAgentPanel();
  const { data: session } = useAgentSession();
  const status = session?.status ?? 'starting';
  const unavailable = status === 'failed' || status === 'stopped';
  const { data: usage } = useAgentUsage(
    status === 'idle',
    shown && placement === 'side',
  );
  const settings = session?.settings ?? null;

  return (
    <Box component="section" aria-label="Agent" className={classes.side}>
      <Group justify="space-between" wrap="nowrap" className={classes.header}>
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" size="md" radius="md" aria-hidden>
            <AgentIcon size={18} stroke={1.7} />
          </ThemeIcon>
          <Title order={2} className={classes.title}>
            Agent
          </Title>
          <AgentStatusDot status={status} />
        </Group>
        <Tooltip label={TO_BAR}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="md"
            aria-label={TO_BAR}
            onClick={showBar}
          >
            <IconLayoutBottombar size={16} stroke={1.7} aria-hidden />
          </ActionIcon>
        </Tooltip>
      </Group>
      <AgentTranscript session={session} />
      <AgentComposer
        layout="side"
        busy={status === 'working'}
        disabled={session === undefined || unavailable}
        tools={
          settings !== null && (
            <AgentSettingsPickers settings={settings} disabled={unavailable} />
          )
        }
        footer={
          usage !== undefined &&
          usage !== null && <AgentUsageMeter usage={usage} />
        }
      />
    </Box>
  );
}
