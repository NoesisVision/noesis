import type { ReactNode } from 'react';
import { Center } from '#/shared/design-system/center.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';

interface ViewPanelProps {
  children: ReactNode;
  className?: string;
  announce?: boolean;
}

export function ViewPanel({
  children,
  className,
  announce = false,
}: ViewPanelProps) {
  return (
    <Center mih="60vh">
      <Stack
        align="center"
        gap="sm"
        maw={420}
        ta="center"
        className={className}
        role={announce ? 'alert' : undefined}
      >
        {children}
      </Stack>
    </Center>
  );
}
