import type { ReactNode } from 'react';
import { Text } from '#/shared/design-system/text.tsx';

export function Remark({ children }: { children: ReactNode }) {
  return (
    <Text mt="xs" fz="sm" c="var(--noesis-secondary-text)">
      {children}
    </Text>
  );
}
