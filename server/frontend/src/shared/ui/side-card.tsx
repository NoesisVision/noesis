import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import classes from './side-card.module.css';

export function SideCard({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <Box className={classes.card}>
      <Group gap={8} wrap="nowrap">
        <Text component="h2" className={classes.title}>
          {title}
        </Text>
        {count !== undefined && (
          <Box component="span" className={classes.count} aria-hidden>
            {count}
          </Box>
        )}
      </Group>
      {children}
    </Box>
  );
}

export function SideRows({ children }: { children: ReactNode }) {
  return <Stack gap={2}>{children}</Stack>;
}

interface SideRowProps {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  href?: string;
  current?: boolean;
  'data-view'?: string;
}

export function SideRow({
  icon,
  label,
  onClick,
  href,
  current = false,
  ...rest
}: SideRowProps) {
  const content = (
    <>
      {icon}
      <Text component="span" size="13px" truncate>
        {label}
      </Text>
    </>
  );
  return href === undefined ? (
    <UnstyledButton
      className={classes.row}
      title={label}
      aria-current={current ? 'location' : undefined}
      onClick={onClick}
      {...rest}
    >
      {content}
    </UnstyledButton>
  ) : (
    <UnstyledButton
      component="a"
      href={href}
      target="_blank"
      rel="noreferrer"
      className={classes.row}
      title={href}
      {...rest}
    >
      {content}
    </UnstyledButton>
  );
}
