import { IconChevronRight } from '@tabler/icons-react';
import {
  CardinalityMark,
  isMarked,
  KindIcon,
  markWordOf,
  type OutlineChange,
} from '#/features/design-docs/element-reader.ts';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { addressOf } from '#/shared/model/element-id.ts';
import {
  BevelFace,
  cardShapeClass,
  shapeOf,
} from '#/shared/ui/diagram-shapes.tsx';
import { type GovernedRules, ruleCountOf } from '../../governed-rules.ts';
import {
  type ExploredElement,
  groupLabelOf,
  groupOf,
  kindWordOf,
  type Slot,
} from '../../system-model-exploration.ts';
import classes from './picture.module.css';

export interface PictureReading {
  selected: string | null;
  changes: ReadonlyMap<string, OutlineChange> | undefined;
  onRead: (id: string) => void;
}

export interface RuledReading extends PictureReading {
  rules: GovernedRules;
}

export const pictureClass = classes.picture;

export const frameClass = `${cardShapeClass} ${classes.frame}`;

export const noteClass = classes.note;

export const standingOf = (
  element: ExploredElement,
  reading: PictureReading,
) => ({
  'data-shape': shapeOf(element.kind, element.pattern),
  'data-kind': element.kind,
  'data-state': reading.selected === element.id ? 'selected' : undefined,
  'data-change': reading.changes?.get(element.id),
  'data-element': element.id,
});

export interface Typed {
  cardinality?: string;
  module?: string | null;
}

export function Face({
  element,
  reading,
  shaped = false,
  folded = false,
  cardinality,
  module = null,
}: Typed & {
  element: ExploredElement;
  reading: PictureReading;
  shaped?: boolean;
  folded?: boolean;
}) {
  const standing = standingOf(element, reading);
  const says = [
    element.name,
    kindWordOf(element),
    markWordOf(cardinality),
    module === null ? null : `from ${module}`,
    folded ? 'folded' : null,
    standing['data-change'],
  ].filter((word) => word != null);
  return (
    <UnstyledButton
      className={shaped ? `${cardShapeClass} ${classes.tag}` : classes.head}
      {...(shaped ? { ...standing, 'data-part': 'tag' } : {})}
      aria-pressed={standing['data-state'] === 'selected'}
      aria-label={says.join(', ')}
      data-element-tip={addressOf(element.id)}
      data-element-kind={groupLabelOf(groupOf(element))}
      onClick={() => reading.onRead(element.id)}
    >
      {shaped && standing['data-shape'] === 'bevel' && <BevelFace />}
      <KindIcon kind={element.kind} pattern={element.pattern} size={16} />
      <span>
        {element.name}
        {isMarked(cardinality) && <CardinalityMark cardinality={cardinality} />}
      </span>
      {!shaped && (
        <span className={classes.kind}>{groupLabelOf(groupOf(element))}</span>
      )}
      {module !== null && (
        <span className={classes.module} data-tip={`From the ${module} module`}>
          {module}
        </span>
      )}
      {folded && (
        <IconChevronRight
          size={12}
          stroke={2.4}
          className={classes.folded}
          data-tip="Holds more · raise the depth to unfold"
          aria-hidden
        />
      )}
    </UnstyledButton>
  );
}

export function SlotFields({ slots }: { slots: readonly Slot[] }) {
  return (
    <ul className={classes.fields}>
      {slots.map((slot) => (
        <li key={`${slot.relation} ${slot.name}`}>
          <span className={classes.slot}>{slot.name}</span>
          <span className={classes.primitive}>
            {slot.typeName}
            {isMarked(slot.cardinality) && (
              <CardinalityMark cardinality={slot.cardinality} />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BehaviorFace({
  behavior,
  holder = null,
  reading,
}: {
  behavior: ExploredElement;
  holder?: ExploredElement | null;
  reading: RuledReading;
}) {
  const notes = [holder?.name, ruleCountOf(reading.rules, behavior.id)].filter(
    (note) => note != null && note !== '',
  );
  return (
    <span className={classes.run}>
      <Face element={behavior} reading={reading} shaped />
      {notes.length > 0 && (
        <span className={classes.note}>{notes.join(' · ')}</span>
      )}
    </span>
  );
}
