import type { ReactElement } from 'react';
import type {
  DesignDocumentInput,
  DesignedRuleInput,
} from '#backend/app/design-docs/design-doc.ts';
import { isUnchanged, valueOf } from '../../../design-doc-field.ts';
import { needNamesOf } from '../../../design-doc-requirements.ts';
import { governorsOf } from '../../../rules.ts';
import type { ElementRef, OwnerRef } from '../element-ref.ts';
import { section } from './section.ts';
import { DescriptionSection } from './sections/description-section.tsx';
import { RuleTraceSection } from './sections/rule-trace-section.tsx';

export const ruleSections = (
  owner: OwnerRef,
  rule: DesignedRuleInput,
  doc: DesignDocumentInput,
): ReactElement[] => {
  const element: ElementRef = { owner, part: 'rules', name: rule.id };
  const traced = valueOf(rule.needs);
  return [
    ...section(RuleTraceSection, 'trace', {
      element,
      kind: rule.kind,
      governors: governorsOf(doc, rule.id),
      needs: traced === null ? null : needNamesOf(traced, doc.needs),
    }),
    ...section(DescriptionSection, 'description', {
      element,
      field: rule.description,
    }),
    ...(isUnchanged(rule.rationale)
      ? []
      : section(DescriptionSection, 'rationale', {
          element,
          title: 'Rationale',
          field: rule.rationale,
        })),
  ];
};
