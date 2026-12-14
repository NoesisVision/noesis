import type { ReactElement } from 'react';
import type { OutlineNode } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { kindOf } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById, findByName } from '../../../change-set.ts';
import { ownerOfPart, partKeyOf } from '../../../design-doc-outline.ts';
import { relationsFrom } from '../../../relations.ts';
import type { OwnerRef } from '../element-ref.ts';
import { propertySections } from './property-sections.tsx';
import { ruleSections } from './rule-sections.tsx';
import { scenarioSections } from './scenario-sections.tsx';

/**
 * A property, found through the element that owns it; a rule or a
 * scenario, by its id, shown under the element its row hangs under.
 */
export const partSections = (
  node: OutlineNode,
  doc: DesignDocumentInput,
): ReactElement[] => {
  if (node.parentPath === null) return [];
  const { elementId: ownerId, rule: ruleId } = ownerOfPart(node.parentPath);
  const owner: OwnerRef = {
    collection: collectionOf(doc, ownerId),
    id: ownerId,
  };

  // A property is a relation from its block, written whether or not the
  // document names the block itself.
  if (node.kind === 'property') {
    const property = findByName(
      relationsFrom(doc, 'property', ownerId),
      node.name,
    );
    return property
      ? propertySections(
          { collection: 'buildingBlocks', id: ownerId },
          property,
        )
      : [];
  }
  if (node.kind === 'rule') {
    const rule = findById(doc.rules, partKeyOf(node));
    return rule ? ruleSections(owner, rule, doc) : [];
  }
  const scenario = findById(doc.scenarios, partKeyOf(node));
  if (scenario === null) return [];
  // A manual process's own scenario hangs under the process, not a rule.
  if (ruleId !== null) return scenarioSections(owner, scenario, ruleId);
  return kindOf(ownerId) === 'manual_process'
    ? scenarioSections(owner, scenario)
    : [];
};

/** The collection the element a part hangs under is in, by its id. */
function collectionOf(
  doc: DesignDocumentInput,
  ownerId: string,
): OwnerRef['collection'] {
  if (kindOf(ownerId) === 'manual_process') return 'manualProcesses';
  if (findById(doc.buildingBlocks, ownerId)) return 'buildingBlocks';
  return findById(doc.behaviors, ownerId) ? 'behaviors' : 'modules';
}
