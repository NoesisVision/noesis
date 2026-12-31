import { Box } from '#/shared/design-system/box.tsx';
import {
  addressOf,
  kindOf,
  nameOf,
  ownerOf,
} from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById } from '../../change-set.ts';
import { valueOf } from '../../design-doc-field.ts';
import {
  governorsOf,
  ruleKindLabelOf,
  ruleNameOf,
  scenariosUnder,
} from '../../rules.ts';
import { ScenarioColumn } from '../element-details/body/scenario-column.tsx';
import { scenarioEntriesOf } from '../element-details/body/scenarios-of.ts';
import { NoteSection } from '../element-details/body/sections/note-section.tsx';
import type { ChangeListItem } from '../element-details/change-list-items.ts';
import { ChangeMarksContext } from '../element-details/change-marks-context.ts';
import { ElementRelations } from '../element-details/element-relations.tsx';
import { DetailsPanel } from './details-panel.tsx';
import { useModelTree } from './element-panel.tsx';
import classes from './architecture-details.module.css';

const linkTo = (id: string): ChangeListItem => ({
  change: 'unchanged',
  label: addressOf(id),
  path: id,
});

export function RulePanel({
  id,
  document,
  onSelectElement,
  onMinimize,
}: {
  id: string;
  document: DesignDocumentInput;
  onSelectElement: (id: string) => void;
  onMinimize: () => void;
}) {
  const modelTree = useModelTree(document, false);
  const rule = findById(document.rules, id);
  const kind = ruleKindLabelOf(valueOf(rule?.kind) ?? null);
  const governors = governorsOf(document, id);
  const behaviors = governors.filter((each) => kindOf(each) === 'behavior');
  const blocks = [...new Set(behaviors.map((each) => ownerOf(each)))];
  const processes = governors.filter((each) => !behaviors.includes(each));
  const scenarios = scenarioEntriesOf(scenariosUnder(document, id), { id });
  return (
    <ChangeMarksContext.Provider value={false}>
      <DetailsPanel
        document={document}
        modelTree={modelTree}
        onSelectElement={onSelectElement}
        onMinimize={onMinimize}
        glance
        eyebrow={kind === null ? 'Rule' : `Rule · ${kind}`}
        title={rule === null ? nameOf(id) : ruleNameOf(rule)}
      >
        <ElementRelations
          relations={[
            { label: 'Building block', items: blocks.map(linkTo) },
            { label: 'Behavior', items: behaviors.map(linkTo) },
            { label: 'Manual process', items: processes.map(linkTo) },
          ]}
          tree={modelTree}
          flush
        />
        {scenarios.length === 0 ? (
          <NoteSection>No scenario illustrates it.</NoteSection>
        ) : (
          <Box mx="-md" className={classes.scenarios}>
            <ScenarioColumn
              scenarios={scenarios}
              headingOrder={3}
              defaultOpen
            />
          </Box>
        )}
      </DetailsPanel>
    </ChangeMarksContext.Provider>
  );
}
