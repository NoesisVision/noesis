import type { ReactNode } from 'react';
import { Text } from '#/shared/design-system/text.tsx';
import { MarkdownEditor } from '#/shared/ui/markdown-editor.tsx';
import {
  type DesignDocFieldInput,
  isUnchanged,
  valueOf,
} from '../../../../design-doc-field.ts';
import type { ElementRef } from '../../element-ref.ts';
import { humanText } from '../../human-mark.tsx';
import { DetailSection } from './detail-section.tsx';

interface DescriptionSectionProps {
  element: ElementRef;
  field: DesignDocFieldInput<string>;
  title?: 'Description' | 'Definition' | 'Rationale';
  plain?: boolean;
  slots?: {
    top?: ReactNode;
    bottom?: ReactNode;
  };
}

export function DescriptionSection({
  field,
  title = 'Description',
  plain = false,
  slots = {},
}: DescriptionSectionProps) {
  const value = valueOf(field);

  return (
    <DetailSection title={title} field={field} muted>
      {slots?.top}
      {isUnchanged(field) || value === null ? (
        <Text c="dimmed" size="sm">
          unchanged
        </Text>
      ) : value.trim() === '' ? (
        <Text c="dimmed" size="sm">
          Not specified.
        </Text>
      ) : plain ? (
        <Text
          size="sm"
          className={humanText([field])}
          style={{ whiteSpace: 'pre-line' }}
        >
          {value}
        </Text>
      ) : (
        <div className={humanText([field])}>
          <MarkdownEditor markdown={value} headingLevel={3} readOnly noMargin />
        </div>
      )}
      {slots?.bottom}
    </DetailSection>
  );
}
