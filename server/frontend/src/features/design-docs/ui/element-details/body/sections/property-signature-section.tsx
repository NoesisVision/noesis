import { Code } from '#/shared/design-system/code.tsx';
import { addressOf } from '#/shared/model/element-id.ts';
import { QualifiedName } from '#/shared/ui/qualified-name.tsx';
import type { Cardinality } from '#backend/app/system-model/system-model.ts';
import {
  type DesignDocFieldInput,
  valueOf,
} from '../../../../design-doc-field.ts';
import { CardinalityMark, isMarked } from '../../cardinality-mark.tsx';
import type { ElementRef } from '../../element-ref.ts';
import { ElementTooltip } from '../../element-tooltip.tsx';
import { Field } from '../../field.tsx';
import { DetailSection } from './detail-section.tsx';

interface PropertySignatureSectionProps {
  element: ElementRef;
  name: string;
  type: DesignDocFieldInput<string>;
  cardinality: DesignDocFieldInput<Cardinality>;
}

export function PropertySignatureSection({
  name,
  type,
  cardinality,
}: PropertySignatureSectionProps) {
  const holds = valueOf(cardinality);
  return (
    <DetailSection>
      <Code block>
        {name}:{' '}
        <Field
          field={type}
          format={addressOf}
          render={(address) => (
            <ElementTooltip
              name={address}
              cardinality={isMarked(holds) ? holds : undefined}
            >
              <span>
                <QualifiedName name={address} />
              </span>
            </ElementTooltip>
          )}
        />
        {isMarked(holds) && <CardinalityMark cardinality={holds} />};
      </Code>
    </DetailSection>
  );
}
