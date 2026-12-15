import { IconLink } from '@tabler/icons-react';
import { createLink, type LinkComponent } from '@tanstack/react-router';
import { clsx } from 'clsx';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Card } from '#/shared/design-system/card.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { IconHeading, type IconComponent } from '#/shared/ui/icon-heading.tsx';
import classes from './card-link.module.css';

interface CardLinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'title' | 'content'
> {
  title: ReactNode;
  icon: IconComponent;
  description?: ReactNode;
  content?: ReactNode;
  headingLevel?: 2 | 3 | 4;
}

function CardLinkBase({
  title,
  icon,
  description,
  content,
  headingLevel = 2,
  className,
  ...props
}: CardLinkProps) {
  return (
    <Card
      component="a"
      padding="lg"
      withBorder
      className={clsx(classes.card, className)}
      {...props}
    >
      <Stack gap={4}>
        <Group justify="space-between" align="center" wrap="nowrap">
          <IconHeading
            title={title}
            icon={icon}
            description={description}
            headingLevel={headingLevel}
          />
          <IconLink
            size={22}
            stroke={1.6}
            className={classes.hint}
            aria-hidden
          />
        </Group>
        {!!content && <Text size="sm">{content}</Text>}
      </Stack>
    </Card>
  );
}

const RoutedCardLink = createLink(CardLinkBase);

export const CardLink: LinkComponent<typeof CardLinkBase> = (props) => (
  <RoutedCardLink preload="intent" {...props} />
);
