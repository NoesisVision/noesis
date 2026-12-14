import type { ReactElement } from 'react';
import type {
  DesignDocumentInput,
  DesignedManualProcessInput,
} from '#backend/app/design-docs/design-doc.ts';
import { invocationItems, ruleItems } from '../change-list-items.ts';
import type { ElementRef } from '../element-ref.ts';
import { section } from './section.ts';
import { ChangeListSection } from './sections/change-list-section.tsx';

/** A manual process: the behaviors it invokes, in no order, and the rules it keeps by hand. */
export const manualProcessSections = (
  process: DesignedManualProcessInput,
  doc: DesignDocumentInput,
): ReactElement[] => {
  const element: ElementRef = { collection: 'manualProcesses', id: process.id };
  return [
    ...section(ChangeListSection, 'behaviors', {
      element,
      title: 'Behaviors',
      kind: 'behavior',
      items: invocationItems(
        doc,
        'manual_process_invokes_behavior',
        process.id,
      ),
    }),
    ...section(ChangeListSection, 'rules', {
      element,
      title: 'Rules',
      kind: 'rule',
      items: ruleItems(doc, process.id),
    }),
  ];
};
