import type { ComponentType, ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import { Title } from '#/shared/design-system/title.tsx';

export type IconComponent = ComponentType<{ size?: number; stroke?: number }>;

export type PageTone = 'gray' | 'teal' | 'violet' | 'brand';

interface IconHeadingProps {
  title: ReactNode;
  icon: IconComponent;
  description?: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4;
  tone?: PageTone;
  eyebrow?: ReactNode;
}

export function IconHeading({
  title,
  icon: Icon,
  description,
  headingLevel = 1,
  tone,
  eyebrow,
}: IconHeadingProps) {
  const isPageHeading = headingLevel === 1;
  return (
    <Group gap="sm" wrap="nowrap" data-page-tone={tone}>
      <ThemeIcon
        variant="light"
        bg={tone && 'var(--noesis-tone-light)'}
        c={tone && 'var(--noesis-tone-light-color)'}
        size={isPageHeading ? 'lg' : 'md'}
        radius="md"
        aria-hidden
      >
        <Icon size={isPageHeading ? 22 : 20} stroke={1.6} />
      </ThemeIcon>
      <Box>
        {!!eyebrow && (
          <Text
            c="var(--noesis-tone-light-color)"
            fz={11}
            fw={700}
            lh={1.4}
            lts="0.08em"
            tt="uppercase"
          >
            {eyebrow}
          </Text>
        )}
        <Title order={headingLevel} size={`h${headingLevel + 1}`} mb={0}>
          {title}
        </Title>
        {!!description && (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        )}
      </Box>
    </Group>
  );
}
