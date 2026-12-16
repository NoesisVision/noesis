import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { ViewPanel } from './view-panel.tsx';
import classes from './status-panel.module.css';

interface StatusPanelProps {
  code?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  announce?: boolean;
  headingLevel?: 1 | 2;
}

export function StatusPanel({
  code,
  title,
  description,
  action,
  announce = false,
  headingLevel = 1,
}: StatusPanelProps) {
  return (
    <ViewPanel announce={announce}>
      {code !== undefined && <Text className={classes.code}>{code}</Text>}
      <Title order={headingLevel} size={`h${headingLevel + 2}`} mb={0}>
        {title}
      </Title>
      {!!description && <Text c="dimmed">{description}</Text>}
      {!!action && <Box mt="xs">{action}</Box>}
    </ViewPanel>
  );
}
