import type { ReactElement } from 'react';
import type { DesignedScenarioInput } from '#backend/app/design-docs/design-doc.ts';
import type { ElementRef, OwnerRef } from '../element-ref.ts';
import { section } from './section.ts';
import { DescriptionSection } from './sections/description-section.tsx';
import { ScenarioStepsSection } from './sections/scenario-steps-section.tsx';

export const scenarioSections = (
  owner: OwnerRef,
  scenario: DesignedScenarioInput,
  /** The id of the rule the scenario illustrates; none for a manual process's own. */
  rule?: string,
): ReactElement[] => {
  const element: ElementRef = {
    owner,
    part: 'scenarios',
    name: scenario.id,
    ...(rule === undefined ? {} : { rule }),
  };
  return [
    ...section(ScenarioStepsSection, 'steps', {
      element,
      scenario,
    }),
    ...section(DescriptionSection, 'description', {
      element,
      field: scenario.description,
    }),
  ];
};
