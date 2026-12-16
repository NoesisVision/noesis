import type { ReactNode } from 'react';
import { Group } from '#/shared/design-system/group.tsx';
import { Modal } from '#/shared/design-system/modal.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import classes from './modal-frame.module.css';

export function ModalFrame({
  opened = true,
  onClose,
  icon,
  iconColor,
  title,
  badge,
  size = 620,
  busy = false,
  children,
}: {
  opened?: boolean;
  onClose: () => void;
  icon: ReactNode;
  iconColor?: string;
  title: string;
  badge?: ReactNode;
  size?: number | string;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <Modal.Root
      opened={opened}
      onClose={onClose}
      size={size}
      radius="lg"
      centered
      closeOnClickOutside={!busy}
      closeOnEscape={!busy}
    >
      <Modal.Overlay />
      <Modal.Content shadow="xl">
        <Modal.Header className={classes.header}>
          <ThemeIcon
            size={44}
            radius="md"
            variant="light"
            color={iconColor}
            aria-hidden
          >
            {icon}
          </ThemeIcon>
          <Modal.Title className={classes.title}>
            {title}
            {badge !== undefined && <span aria-hidden="true">{badge}</span>}
          </Modal.Title>
          <Modal.CloseButton size="lg" disabled={busy} />
        </Modal.Header>
        {children}
      </Modal.Content>
    </Modal.Root>
  );
}

export function ModalBody({ children }: { children: ReactNode }) {
  return <div className={classes.body}>{children}</div>;
}

export function ModalFooter({
  note,
  children,
}: {
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={classes.footer}>
      <Text size="xs" c="dimmed">
        {note}
      </Text>
      <Group gap="xs">{children}</Group>
    </div>
  );
}
