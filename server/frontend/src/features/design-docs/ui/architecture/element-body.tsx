import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { bodySections } from '../element-details/body/body-sections.tsx';
import {
  SCENARIO_COLUMN_ID,
  ScenarioColumn,
} from '../element-details/body/scenario-column.tsx';
import { ScenarioFocusProvider } from '../element-details/body/scenario-focus.tsx';
import { scenariosOf } from '../element-details/body/scenarios-of.ts';
import { NoteSection } from '../element-details/body/sections/note-section.tsx';
import { OwnerChangeContext } from '../element-details/change-marks-context.ts';
import { ownerOfScenarios } from '../element-details/element-detail.tsx';
import { useNewScenarioOwner } from '../unit-editor/new-buttons.tsx';
import classes from './architecture-details.module.css';

export function ElementBody({
  id,
  document: doc,
  modelTree,
  amongModel = false,
}: {
  id: string;
  document: DesignDocumentInput;
  modelTree: OutlineTree;
  amongModel?: boolean;
}) {
  const node = modelTree.byPath.get(id);
  const owner = node === undefined ? undefined : ownerOfScenarios(node);
  const addable = useNewScenarioOwner(owner) !== null;
  if (node === undefined) return null;
  const scenarios = scenariosOf(node, doc);
  const sections = bodySections(node, doc, modelTree);
  const shown = scenarios.length > 0 || addable;
  return (
    <ScenarioFocusProvider key={id} scenarios={scenarios}>
      <Stack gap="xl">
        {sections.length > 0 || shown ? (
          <OwnerChangeContext.Provider value={node.change}>
            {sections}
          </OwnerChangeContext.Provider>
        ) : (
          <NoteSection>
            {amongModel
              ? 'Nothing in it: no properties, behaviors or rules.'
              : 'The design names nothing inside it.'}
          </NoteSection>
        )}
      </Stack>
      {shown && (
        <Box mx="-md" className={classes.scenarios}>
          <ScenarioColumn
            scenarios={scenarios}
            id={SCENARIO_COLUMN_ID}
            owner={owner}
          />
        </Box>
      )}
    </ScenarioFocusProvider>
  );
}
