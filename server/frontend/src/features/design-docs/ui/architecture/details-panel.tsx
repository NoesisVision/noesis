import { IconArrowsDiagonalMinimize2 } from '@tabler/icons-react';
import { type ReactNode, useMemo } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { ChangeBadge } from '../element-details/change-badge.tsx';
import { DesignDocumentContext } from '../element-details/design-document-context.ts';
import { ElementNavigationContext } from '../element-details/element-navigation.ts';
import { GlanceReadingContext } from '../element-details/glance-reading.ts';
import classes from './architecture-details.module.css';

export interface DetailsPanelProps {
  document: DesignDocumentInput;
  modelTree: OutlineTree;
  onSelectElement: (id: string) => void;
  glance?: boolean;
  onMinimize?: () => void;
  eyebrow: string;
  title: string;
  change?: OutlineChange;
  address?: string;
  children: ReactNode;
}

export function DetailsPanel({
  document,
  modelTree,
  onSelectElement,
  glance = false,
  onMinimize,
  eyebrow,
  title,
  change = 'unchanged',
  address,
  children,
}: DetailsPanelProps) {
  const navigation = useMemo(
    () => ({
      has: (path: string) => modelTree.byPath.has(path),
      select: onSelectElement,
    }),
    [modelTree, onSelectElement],
  );
  return (
    <DesignDocumentContext.Provider value={document}>
      <ElementNavigationContext.Provider value={navigation}>
        <GlanceReadingContext.Provider value={glance}>
          <Stack gap="md" p="md" data-glance={glance || undefined}>
            <Group
              component="header"
              align="flex-start"
              gap="xs"
              wrap="nowrap"
              className={classes.head}
            >
              <Stack gap={2} flex={1} miw={0}>
                <Group gap={6} wrap="nowrap" miw={0}>
                  <Text
                    component="span"
                    fz={11}
                    fw={600}
                    lts="0.06em"
                    tt="uppercase"
                    c="var(--noesis-secondary-text)"
                    truncate
                  >
                    {eyebrow}
                  </Text>
                  <ChangeBadge change={change} />
                </Group>
                <Title order={2} size="h4" className={classes.wraps}>
                  {title}
                </Title>
              </Stack>
              {onMinimize !== undefined && (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label="Minimize the details"
                  title="Minimize the details"
                  onClick={onMinimize}
                >
                  <IconArrowsDiagonalMinimize2
                    size={18}
                    stroke={1.6}
                    aria-hidden
                  />
                </ActionIcon>
              )}
            </Group>
            {address !== undefined && (
              <Text
                component="span"
                fz="xs"
                mt="calc(-1 * var(--mantine-spacing-sm))"
                className={`${classes.wraps} ${classes.address}`}
              >
                {address}
              </Text>
            )}
            <Stack gap="xl">{children}</Stack>
          </Stack>
        </GlanceReadingContext.Provider>
      </ElementNavigationContext.Provider>
    </DesignDocumentContext.Provider>
  );
}
