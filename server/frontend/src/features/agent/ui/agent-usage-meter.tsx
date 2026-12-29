import { useState } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Divider } from '#/shared/design-system/divider.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Progress } from '#/shared/design-system/progress.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import type { AgentUsage } from '#backend/app/agent/agent-settings.ts';
import {
  limitColor,
  planLabel,
  resetLabel,
  tokenCount,
  totalTokens,
} from '../agent-settings.model.ts';
import classes from './agent-surface.module.css';

/** The conversation's tokens and the nearest plan limit; opens to every window. */
export function AgentUsageMeter({ usage }: { usage: AgentUsage }) {
  const [open, setOpen] = useState(false);
  const tokens = tokenCount(totalTokens(usage));
  const first = usage.limits[0];
  const label =
    first === undefined
      ? `Usage: ${tokens} tokens in this conversation`
      : `Usage: ${tokens} tokens in this conversation, ${Math.round(first.used)}% of the ${first.name.toLowerCase()} used`;

  return (
    <Popover
      opened={open}
      onDismiss={() => setOpen(false)}
      trapFocus
      returnFocus
      position="top"
      offset={8}
      width="target"
      shadow="md"
      radius="md"
    >
      <Popover.Target>
        <UnstyledButton
          className={classes.meter}
          aria-label={label}
          aria-expanded={open}
          onClick={() => setOpen((was) => !was)}
        >
          <Text component="span" size="xs">
            <b>{tokens}</b> tokens
          </Text>
          {first !== undefined && (
            <>
              <Text component="span" size="xs" c="dimmed" aria-hidden>
                ·
              </Text>
              <Text component="span" size="xs">
                {first.name}
              </Text>
              <Progress
                className={classes.meterBar}
                value={first.used}
                color={limitColor(first.used)}
                size="sm"
                radius="xl"
                aria-hidden
              />
              <Text component="span" size="xs" fw={600}>
                {Math.round(first.used)}%
              </Text>
            </>
          )}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <UsageDetails usage={usage} />
      </Popover.Dropdown>
    </Popover>
  );
}

function UsageDetails({ usage }: { usage: AgentUsage }) {
  const now = new Date();
  const { input, output, cache } = usage.tokens;
  return (
    <Box>
      <Text size="sm" fw={700}>
        This conversation
      </Text>
      <Group gap="lg" mt={8} mb={4}>
        <Figure value={tokenCount(totalTokens(usage))} unit="tokens" />
        <Figure value={`$${usage.costUsd.toFixed(2)}`} unit="cost" />
        {usage.context !== null && (
          <Figure value={`${Math.round(usage.context)}%`} unit="of context" />
        )}
      </Group>
      <Text size="xs" c="dimmed" ff="monospace">
        in {tokenCount(input)} · out {tokenCount(output)} · cache{' '}
        {tokenCount(cache)}
      </Text>
      {usage.limits.length > 0 && (
        <>
          <Divider my="sm" />
          <Group justify="space-between" mb={8}>
            <Text size="sm" fw={700}>
              Plan limits
            </Text>
            {usage.plan !== null && (
              <Text size="xs" c="dimmed">
                {planLabel(usage.plan)}
              </Text>
            )}
          </Group>
          {usage.limits.map((limit) => {
            const reset = resetLabel(limit.resetsAt, now);
            return (
              <Box key={limit.name} mb={10}>
                <Group justify="space-between" gap="xs" mb={4}>
                  <Text size="xs" fw={600}>
                    {limit.name}
                  </Text>
                  <Text size="xs">
                    <b>{Math.round(limit.used)}% used</b>
                    {reset !== null && (
                      <Text component="span" size="xs" c="dimmed">
                        {' '}
                        · {reset}
                      </Text>
                    )}
                  </Text>
                </Group>
                <Progress
                  value={limit.used}
                  color={limitColor(limit.used)}
                  size="sm"
                  radius="xl"
                  aria-label={`${limit.name}: ${Math.round(limit.used)}% used`}
                />
              </Box>
            );
          })}
          <Text size="xs" c="dimmed">
            Claude reports plan limits as a share of the plan, not in tokens.
          </Text>
        </>
      )}
    </Box>
  );
}

function Figure({ value, unit }: { value: string; unit: string }) {
  return (
    <Box>
      <Text size="lg" fw={600} lh={1.2}>
        {value}
      </Text>
      <Text size="xs" c="dimmed">
        {unit}
      </Text>
    </Box>
  );
}
