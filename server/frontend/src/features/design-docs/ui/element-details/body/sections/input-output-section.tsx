import { IconArrowsExchange } from '@tabler/icons-react';
import type { ChangeListItem } from '../../change-list-items.ts';
import { type ElementRef, partOwnerOf } from '../../element-ref.ts';
import { SignatureCard } from './behaviors-section.tsx';
import { DetailSection } from './detail-section.tsx';

interface InputOutputSectionProps {
  element: ElementRef;
  input: ChangeListItem[];
  output: ChangeListItem[];
}

export function InputOutputSection({
  element,
  input,
  output,
}: InputOutputSectionProps) {
  return (
    <DetailSection title="Input / Output" icon={<IconArrowsExchange />}>
      <SignatureCard
        inputs={input}
        outputs={output}
        owner={partOwnerOf(element)}
      />
    </DetailSection>
  );
}
