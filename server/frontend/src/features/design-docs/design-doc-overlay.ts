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

/*
 * A design laid over the model it changes, as the backend merges them (its
 * `applyDesignDoc`, the one merge of a design into a model): the system
 * model as it would be with the design done, read so the model's
 * exploration can draw a design among what it touches. What the design
 * removes stays in, so it can be drawn as removed.
 */

export interface DesignOverlay {
  /** The model with the design applied: what the exploration draws. */
  model: SystemModel;
  /** What the design does to each element it names; an element it leaves alone is absent. */
  changes: ReadonlyMap<string, OutlineChange>;
  /**
   * The elements drawn as cards that the design speaks of: those it adds,
   * modifies or removes, and those a relation it changes hangs from. Read
   * from the design, where the rest is read from the model.
   */
  designed: ReadonlySet<string>;
}

/** The backend's answer, read as the exploration reads it. */
export const overlayOf = (applied: AppliedDesign): DesignOverlay => ({
  model: applied.model,
  changes: new Map(Object.entries(applied.changes)),
  designed: new Set(applied.designed),
});

/**
 * What the exploration of a design opens on: every element it speaks of,
 * and the modules and blocks that hold them, so a behavior is drawn on its
 * block. Nothing else of the model: the reader brings that in.
 */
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

/** What a set of the design's names, by key; and the model's items it does not, carried as the model's own. */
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

/**
 * A design read in place among the model it changes: what it adds,
 * modifies and removes, as it says, and beside it every element and
 * relation of the model it leaves unsaid, carried as the model's own
 * (`kept`), so a block the design changes still reads with the behaviors
 * and properties the model gives it. `model` is the model's own reading
 * (`designOf`), of the overlay: what the design names it already holds as
 * the design has it, and is left to the design.
 */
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
