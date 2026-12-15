import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import {
  type ElementChoice,
  NO_PICKS,
} from '#/features/system-model/exploration-choice.ts';
import { parentOf } from '#/shared/model/element-id.ts';
import type { AppliedDesign } from '#backend/app/design-docs/apply-design-doc.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { type ChangeSetInput, idsIn, kept, writtenIn } from './change-set.ts';
import { relationKeyOf } from './relations.ts';

export interface DesignOverlay {
  model: SystemModel;
  changes: ReadonlyMap<string, OutlineChange>;
  designed: ReadonlySet<string>;
}

export const overlayOf = (applied: AppliedDesign): DesignOverlay => ({
  model: applied.model,
  changes: new Map(Object.entries(applied.changes)),
  designed: new Set(applied.designed),
});

export function opensOnOf({ model, designed }: DesignOverlay): ElementChoice {
  const held = new Set<string>(
    [...model.modules, ...model.buildingBlocks, ...model.behaviors].map(
      ({ id }) => id,
    ),
  );
  const added = new Set<string>();
  for (const id of designed) {
    added.add(id);
    for (let at = parentOf(id); at !== null && held.has(at); at = parentOf(at))
      added.add(at);
  }
  return { shown: new Set(), picks: { ...NO_PICKS, added } };
}

function withKept<Item extends object, Key>(
  set: ChangeSetInput<Item, Key> | undefined,
  model: ChangeSetInput<Item, Key> | undefined,
  named: ReadonlySet<string>,
  keyOf: (item: Item) => string,
): ChangeSetInput<Item, Key> {
  const carried = writtenIn(model)
    .filter((item) => !named.has(keyOf(item)))
    .map(kept);
  return {
    added: [...(set?.added ?? []), ...carried],
    modified: set?.modified,
    removed: set?.removed,
  };
}

export function readingOf(
  design: DesignDocumentInput,
  model: DesignDocumentInput,
): DesignDocumentInput {
  const byId = <Item extends { id: string }>(
    set: ChangeSetInput<Item, string> | undefined,
    of: ChangeSetInput<Item, string> | undefined,
  ) => withKept(set, of, new Set(idsIn(set)), ({ id }) => id);
  const relations = design.relations;
  const namedRelations = new Set(
    [
      ...(relations?.added ?? []),
      ...(relations?.modified ?? []),
      ...(relations?.removed ?? []),
    ].map(relationKeyOf),
  );
  return {
    ...design,
    modules: byId(design.modules, model.modules),
    buildingBlocks: byId(design.buildingBlocks, model.buildingBlocks),
    behaviors: byId(design.behaviors, model.behaviors),
    rules: byId(design.rules, model.rules),
    scenarios: byId(design.scenarios, model.scenarios),
    actors: byId(design.actors, model.actors),
    manualProcesses: byId(design.manualProcesses, model.manualProcesses),
    relations: withKept(
      relations,
      model.relations,
      namedRelations,
      relationKeyOf,
    ),
  };
}
