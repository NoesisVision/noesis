import { createLink, type LinkComponent } from '@tanstack/react-router';
import { clsx } from 'clsx';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import type { IconComponent } from '#/shared/ui/icon-heading.tsx';
import classes from './tile-link.module.css';

interface TileLinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'title'
> {
  title: ReactNode;
  icon: IconComponent;
  tone?: string;
  kind: ReactNode;
  meta?: ReactNode;
  metaItalic?: boolean;
  dot?: boolean;
  headingLevel?: 2 | 3 | 4;
}

function TileLinkBase({
  title,
  icon: Icon,
  tone,
  kind,
  meta,
  metaItalic = false,
  dot = false,
  headingLevel = 3,
  className,
  ...props
}: TileLinkProps) {
  return (
    <Box
      component="a"
      className={clsx(classes.tile, className)}
      data-tone={tone}
      {...props}
    >
      <ThemeIcon
        size="xl"
        radius="md"
        variant={tone === undefined ? 'default' : 'light'}
        color={tone}
        aria-hidden
      >
        <Icon size={20} stroke={1.6} />
      </ThemeIcon>
      <Box className={classes.text}>
        <Text component={`h${headingLevel}`} fw={600} className={classes.title}>
          {title}
        </Text>
        <Text size="sm" c="var(--noesis-secondary-text)">
          {kind}
        </Text>
        {meta !== undefined && (
          <Text
            size="sm"
            c="dimmed"
            mt={6}
            fs={metaItalic ? 'italic' : undefined}
          >
            {meta}
          </Text>
        )}
      </Box>
      {dot && (
        <Box
          component="span"
          className={classes.dot}
          bg={`${tone}.6`}
          aria-hidden
        />
      )}
    </Box>
  );
}

const RoutedTileLink = createLink(TileLinkBase);

export const TileLink: LinkComponent<typeof TileLinkBase> = (props) => (
  <RoutedTileLink preload="intent" {...props} />
);
