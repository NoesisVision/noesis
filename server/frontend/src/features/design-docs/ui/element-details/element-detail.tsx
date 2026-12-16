import { clsx } from 'clsx';
import { useMemo } from 'react';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import type { OutlineNode } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { Group } from '#/shared/design-system/group.tsx';
import { useElementSize } from '#/shared/design-system/hooks.ts';
import { Title } from '#/shared/design-system/title.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById } from '../../change-set.ts';
import type { PartOwner, UnitRef } from '../../design-doc-edit.ts';
import type { DesignDocFieldInput } from '../../design-doc-field.ts';
import { InlineText } from '../unit-editor/inline-text.tsx';
import { useNewScenarioOwner } from '../unit-editor/new-buttons.tsx';
import { useWritableUnit } from '../unit-editor/writable-unit.ts';
import { bodySections } from './body/body-sections.tsx';
import { SCENARIO_COLUMN_ID, ScenarioColumn } from './body/scenario-column.tsx';
import { ScenarioFocusProvider } from './body/scenario-focus.tsx';
import { scenariosOf } from './body/scenarios-of.ts';
import { ChangeBadge } from './change-badge.tsx';
import {
  extendedItems,
  extenderItems,
  invocationItems,
  invokerItems,
} from './change-list-items.ts';
import { OwnerChangeContext } from './change-marks-context.ts';
import { DesignDocumentContext } from './design-document-context.ts';
import { DetailBreadcrumb } from './detail-breadcrumb.tsx';
import { ElementColumns } from './element-columns.tsx';
import { ElementDefinition } from './element-definition.tsx';
import { ElementNavigationContext } from './element-navigation.ts';
import { ElementRelations } from './element-relations.tsx';
import { humanText, WrittenBy, writtenByHuman } from './human-mark.tsx';
import classes from './element-detail.module.css';

export function ElementDetail({
  node,
  path,
  document: doc,
  onSelect,
  tree,
}: {
  node: OutlineNode;
  path: readonly OutlineNode[];
  document: DesignDocumentInput;
  onSelect: (path: string) => void;
  tree: OutlineTree;
}) {
  const navigation = useMemo(
    () => ({ has: (path: string) => tree.byPath.has(path), select: onSelect }),
    [tree, onSelect],
  );
  const extended =
    node.kind === 'building_block' && node.elementId
      ? extendedItems(doc, node.elementId)
      : [];
  const extenders =
    node.kind === 'building_block' && node.elementId
      ? extenderItems(doc, node.elementId)
      : [];
  const people = peopleRelationsOf(doc, node);
  const designed = designedOf(doc, node);
  const definition: DesignDocFieldInput<string> | undefined =
    designed === undefined
      ? undefined
      : (designed?.definition ?? { changed: false });
  const scenarios = scenariosOf(node, doc);
  const scenariosAddable = useNewScenarioOwner(ownerOfScenarios(node)) !== null;
  const { ref: bodyRef, width: bodyWidth } = useElementSize();
  const badges = (
    <Group gap="xs" className={classes.badges}>
      <ChangeBadge change={node.change} />
    </Group>
  );
  const lead = (
    <>
      <DetailBreadcrumb path={path} onSelect={onSelect} />
      <header className={classes.header}>
        <span className={classes.tile}>
          <KindIcon kind={node.kind} pattern={node.pattern} size={22} />
        </span>
        <div className={classes.heading}>
          {node.patternLabel !== null && (
            <div className={classes.kind}>
              <span className={classes.pattern}>{node.patternLabel}</span>
            </div>
          )}
          <div className={classes.title}>
            <Title order={2} className={classes.name}>
              <NodeName node={node} field={designed?.name} />
            </Title>
            {badges}
          </div>
        </div>
      </header>
      <ElementRelations
        key={`relations:${node.path}`}
        relations={[
          { label: 'Extends', items: extended },
          { label: 'Extended by', items: extenders },
          ...people,
        ]}
        tree={tree}
      />
      {definition !== undefined && (
        <ElementDefinition
          key={node.path}
          element={elementRefOf(node)}
          field={definition}
        />
      )}
    </>
  );
  return (
    <DesignDocumentContext.Provider value={doc}>
      <ElementNavigationContext.Provider value={navigation}>
        <div ref={bodyRef} className={classes.body}>
          <ScenarioFocusProvider key={node.path} scenarios={scenarios}>
            <ElementColumns
              width={bodyWidth}
              lead={lead}
              sections={
                <OwnerChangeContext.Provider value={node.change}>
                  {bodySections(node, doc, tree)}
                </OwnerChangeContext.Provider>
              }
              scenarios={
                scenarios.length > 0 || scenariosAddable ? (
                  <ScenarioColumn
                    scenarios={scenarios}
                    id={SCENARIO_COLUMN_ID}
                    owner={ownerOfScenarios(node)}
                  />
                ) : null
              }
            />
          </ScenarioFocusProvider>
        </div>
      </ElementNavigationContext.Provider>
    </DesignDocumentContext.Provider>
  );
}

function elementRefOf(node: OutlineNode): UnitRef | null {
  if (node.elementId === null) return null;
  return node.kind === 'module' ||
    node.kind === 'building_block' ||
    node.kind === 'behavior' ||
    node.kind === 'actor' ||
    node.kind === 'manual_process'
    ? { kind: node.kind, id: node.elementId }
    : null;
}

function peopleRelationsOf(doc: DesignDocumentInput, node: OutlineNode) {
  const id = node.elementId;
  if (id === null) return [];
  switch (node.kind) {
    case 'actor':
      return [
        {
          label: 'Invokes',
          items: invocationItems(doc, 'actor_invokes_behavior', id),
        },
      ];
    case 'behavior':
      return [{ label: 'Invoked by', items: invokerItems(doc, id) }];
    default:
      return [];
  }
}

function NodeName({
  node,
  field,
}: {
  node: OutlineNode;
  field: DesignDocFieldInput<string> | undefined;
}) {
  const writable = useWritableUnit(elementRefOf(node));
  if (writable === null)
    return <WrittenBy fields={[field]}>{node.name}</WrittenBy>;
  return (
    <InlineText
      label="Name"
      human={writtenByHuman([field])}
      value={node.name}
      className={clsx(classes.nameText, humanText([field]))}
      onSave={(name) => writable.save({ name })}
    />
  );
}

function designedOf(doc: DesignDocumentInput, node: OutlineNode) {
  if (!node.elementId) return undefined;
  switch (node.kind) {
    case 'module':
      return findById(doc.modules, node.elementId) ?? null;
    case 'building_block':
      return findById(doc.buildingBlocks, node.elementId) ?? null;
    case 'behavior':
      return findById(doc.behaviors, node.elementId) ?? null;
    case 'actor':
      return findById(doc.actors, node.elementId) ?? null;
    case 'manual_process':
      return findById(doc.manualProcesses, node.elementId) ?? null;
    default:
      return undefined;
  }
}

export function ownerOfScenarios(node: OutlineNode): PartOwner | undefined {
  const ref = elementRefOf(node);
  return ref === null || ref.kind === 'actor' || ref.kind === 'manual_process'
    ? undefined
    : { kind: ref.kind as PartOwner['kind'], id: ref.id };
}
