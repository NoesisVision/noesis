import { clsx } from 'clsx';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Divider } from '#/shared/design-system/divider.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { type DesignDocFieldInput } from '../../../../design-doc-field.ts';
import { WrittenBy } from '../../human-mark.tsx';
import classes from './detail-section.module.css';

interface DetailSectionProps
  extends PropsWithChildren, Omit<ComponentProps<typeof Stack>, 'title'> {
  title?: ReactNode;
  icon?: ReactNode;
  field?: DesignDocFieldInput<unknown>;
  muted?: boolean;
  count?: number;
  order?: 2 | 3 | 4;
}

export function DetailSection({
  title,
  icon,
  children,
  className,
  field,
  muted,
  count,
  order,
  ...props
}: DetailSectionProps) {
  return (
    <Stack
      component="section"
      gap={10}
      className={clsx(classes.root, muted && classes.muted, className)}
      {...props}
    >
      {muted && <Divider mb="xs" />}
      {!!title && (
        <Group
          component={order === undefined ? 'div' : `h${order}`}
          gap="xs"
          wrap="nowrap"
          m={0}
          className={classes.title}
        >
          {icon && (
            <Box component="span" className={classes.icon} aria-hidden="true">
              {icon}
            </Box>
          )}
          <WrittenBy fields={[field]}>{title}</WrittenBy>
          {count !== undefined && count > 0 && (
            <Box component="span" className={classes.count}>
              {count}
            </Box>
          )}
        </Group>
      )}
      <Box>{children}</Box>
    </Stack>
  );
}
