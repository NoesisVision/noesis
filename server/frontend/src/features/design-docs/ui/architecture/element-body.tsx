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

/**
 * The element as the model reads it, below what the architecture finds. The
 * document and the way to another element are the details' own, given
 * around it.
 */
export function ElementBody({
  id,
  document: doc,
  modelTree,
  amongModel = false,
}: {
  id: string;
  document: DesignDocumentInput;
  /** The model's own tree, which the body sections read through. */
  modelTree: OutlineTree;
  /**
   * Whether the document holds what the model gives the element too — a
   * model as it stands, or a design read among it — so an element with
   * nothing listed has nothing; else the design alone, which may only
   * leave it unsaid.
   */
  amongModel?: boolean;
}) {
  // A manual process is a row under each actor that performs it.
  const node =
    modelTree.byPath.get(id) ??
    modelTree.nodes.find(({ elementId }) => elementId === id);
  const owner = node === undefined ? undefined : ownerOfScenarios(node);
  // Shown with none yet where one can be added, as the Model view does.
  const addable = useNewScenarioOwner(owner) !== null;
  if (node === undefined) return null;
  const scenarios = scenariosOf(node, doc);
  const sections = bodySections(node, doc, modelTree);
  const shown = scenarios.length > 0 || addable;
  return (
    // Keyed, so every scenario is folded again on another element.
    <ScenarioFocusProvider key={id} scenarios={scenarios}>
      <Stack gap="xl">
        {sections.length > 0 || shown ? (
          // Its slots marked one by one only if it is not added or removed whole.
          <OwnerChangeContext.Provider value={node.change}>
            {sections}
          </OwnerChangeContext.Provider>
        ) : (
          // Said, so an empty element does not read as a panel gone wrong:
          // empty where the model is read too, else only left unsaid.
          <NoteSection>
            {amongModel
              ? 'Nothing in it: no properties, behaviors or rules.'
              : 'The design names nothing inside it.'}
          </NoteSection>
        )}
      </Stack>
      {/* Under the sections: the pane is too narrow for a column beside them. */}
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
