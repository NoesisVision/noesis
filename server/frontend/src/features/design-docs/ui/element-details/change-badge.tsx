import type { ReactNode } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { CHANGE_COLOUR } from '#/features/design-docs/ui/model-tree/outline-change.ts';
import { Badge, type BadgeProps } from '#/shared/design-system/badge.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { useChangeMarks } from './change-marks-context.ts';

interface ChangeBadge {
  change: OutlineChange;
  children?: ReactNode;
  size?: BadgeProps['size'];
  inline?: boolean;
}

export function ChangeBadge({
  change,
  children = change,
  size = 'xs',
  inline,
}: ChangeBadge) {
  const marked = useChangeMarks();
  const colour = CHANGE_COLOUR[change];
  if (!marked || colour === null) return null;
  return (
    <Badge
      component={inline ? 'span' : 'div'}
      color={colour}
      variant="light"
      size={size}
      tt="capitalize"
      leftSection={
        <Box
          component="span"
          aria-hidden
          display="block"
          w={6}
          h={6}
          bg={`${colour}.6`}
          style={{ borderRadius: '50%' }}
        />
      }
    >
      {children}
    </Badge>
  );
}
