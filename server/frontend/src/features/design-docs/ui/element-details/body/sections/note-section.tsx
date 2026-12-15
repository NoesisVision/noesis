import type { PropsWithChildren } from 'react';
import { Text } from '#/shared/design-system/text.tsx';
import { DetailSection } from './detail-section.tsx';

export function NoteSection({ children }: PropsWithChildren) {
  return (
    <DetailSection>
      <Text c="dimmed" size="sm">
        {children}
      </Text>
    </DetailSection>
  );
}
