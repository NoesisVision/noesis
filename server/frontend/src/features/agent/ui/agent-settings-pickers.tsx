import {
  IconCheck,
  IconChevronDown,
  IconCpu,
  IconGauge,
  IconShield,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { AgentSettings } from '#backend/app/agent/agent-settings.ts';
import {
  effortLabel,
  effortsOf,
  MODEL_DEFAULT_EFFORT,
  modelLabel,
  PERMISSION_MODES,
  permissionLabel,
} from '../agent-settings.model.ts';
import { useChangeAgentSettings } from '../agent.api.ts';
import classes from './agent-surface.module.css';

interface Option {
  key: string;
  label: string;
  description: string;
  selected: boolean;
  choose: () => void;
}

/** Mode, model and effort, each a menu under the message box; a change holds from the next message. */
export function AgentSettingsPickers({
  settings,
  disabled,
}: {
  settings: AgentSettings;
  disabled: boolean;
}) {
  const change = useChangeAgentSettings();
  const efforts = effortsOf(settings);
  const busy = disabled || change.isPending;

  return (
    <>
      <Picker
        title="Permission mode"
        value={permissionLabel(settings.permission)}
        icon={<IconShield size={13} stroke={2} aria-hidden />}
        disabled={busy}
        options={PERMISSION_MODES.map(({ value, label, description }) => ({
          key: value,
          label,
          description,
          selected: value === settings.permission,
          choose: () => change.mutate({ permission: value }),
        }))}
      />
      <Picker
        title="Model"
        value={modelLabel(settings)}
        icon={<IconCpu size={13} stroke={2} aria-hidden />}
        disabled={busy || settings.models.length === 0}
        options={settings.models.map(({ value, label, description }) => ({
          key: value,
          label,
          description,
          selected: value === settings.model,
          choose: () => change.mutate({ model: value }),
        }))}
      />
      {efforts.length > 0 && (
        <Picker
          title="Effort"
          value={effortLabel(settings.effort)}
          icon={<IconGauge size={13} stroke={2} aria-hidden />}
          disabled={busy}
          options={[MODEL_DEFAULT_EFFORT, ...efforts].map(
            ({ value, label, description }) => ({
              key: value ?? 'default',
              label,
              description,
              selected: value === settings.effort,
              choose: () => change.mutate({ effort: value }),
            }),
          )}
        />
      )}
    </>
  );
}

function Picker({
  title,
  value,
  icon,
  disabled,
  options,
}: {
  title: string;
  value: string;
  icon: ReactNode;
  disabled: boolean;
  options: Option[];
}) {
  return (
    <Menu position="top-start" offset={6} width={260} shadow="md" radius="md">
      <Menu.Target>
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          className={classes.picker}
          leftSection={icon}
          rightSection={<IconChevronDown size={12} stroke={2} aria-hidden />}
          aria-label={`${title}: ${value}`}
          disabled={disabled}
        >
          {value}
        </Button>
      </Menu.Target>
      <Menu.Dropdown className={classes.pickerList}>
        <Menu.Label>{title}</Menu.Label>
        {options.map((option) => (
          <Menu.Item
            key={option.key}
            onClick={option.choose}
            leftSection={
              <Box className={classes.pickerMark}>
                {option.selected && <IconCheck size={14} aria-hidden />}
              </Box>
            }
          >
            <Text size="sm" fw={600}>
              {option.label}
              {option.selected && <VisuallyHidden>, chosen</VisuallyHidden>}
            </Text>
            <Text size="xs" c="dimmed">
              {option.description}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
