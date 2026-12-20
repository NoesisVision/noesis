import { type Icon, IconChevronDown } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Badge } from '#/shared/design-system/badge.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Switch } from '#/shared/design-system/switch.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import classes from './canvas-toolbar.module.css';

export function CanvasToolbar({
  children,
  end,
  note,
}: {
  children: ReactNode;
  end?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <Box flex="none" className={classes.toolbar}>
      <Group justify="space-between" gap={12} mih={44}>
        <Group gap={8}>{children}</Group>
        {end !== undefined && <Box ml="auto">{end}</Box>}
      </Group>
      {note !== undefined && note !== null && (
        <Text fz="xs" mt={8} c="var(--noesis-secondary-text)">
          {note}
        </Text>
      )}
    </Box>
  );
}

export function ToolbarPill({ children }: { children: ReactNode }) {
  return (
    <Group gap={2} wrap="nowrap" className={classes.pill}>
      {children}
    </Group>
  );
}

export function ToolbarDivider() {
  return <Box className={classes.divider} aria-hidden />;
}

export interface ToolbarOption {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToolbarOptions({
  label,
  icon: ButtonIcon,
  title,
  options,
  onOpened,
}: {
  label: string;
  icon: Icon;
  title: string;
  options: ToolbarOption[];
  onOpened?: (opened: boolean) => void;
}) {
  const on = options.filter(({ checked }) => checked).length;
  return (
    <Popover
      position="bottom-start"
      width={220}
      shadow="md"
      clickOutsideEvents={['pointerdown']}
      onOpen={() => onOpened?.(true)}
      onClose={() => onOpened?.(false)}
    >
      <Popover.Target>
        <Button
          variant="subtle"
          color="gray"
          leftSection={<ButtonIcon size={16} stroke={1.6} aria-hidden />}
          rightSection={<IconChevronDown size={14} stroke={1.6} aria-hidden />}
        >
          {label}
          {on > 0 && (
            <Badge
              component="span"
              size="xs"
              variant="light"
              circle
              ml={6}
              aria-label={`${on} on`}
            >
              {on}
            </Badge>
          )}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="xs" fw={600} c="dimmed" mb="xs">
          {title}
        </Text>
        <Box className={classes.switches}>
          {options.map((option) => (
            <Switch
              key={option.label}
              size="sm"
              labelPosition="left"
              label={option.label}
              checked={option.checked}
              onChange={(event) => option.onChange(event.currentTarget.checked)}
            />
          ))}
        </Box>
      </Popover.Dropdown>
    </Popover>
  );
}
