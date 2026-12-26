import { BevelFace } from '#/shared/ui/diagram-shapes.tsx';
import type { Boundary, BoundaryPart } from '../../boundary.ts';
import type { ExploredElement } from '../../system-model-exploration.ts';
import {
  Face,
  frameClass,
  pictureClass,
  type PictureReading,
  SlotFields,
  standingOf,
  type Typed,
} from './picture-face.tsx';
import classes from './boundary.module.css';

export interface BoundaryReading extends PictureReading {
  depth: number;
  primitives: boolean;
  behaviors: boolean;
  outside: boolean;
}

type HeldPart = BoundaryPart & { element: ExploredElement };

const isHeld = (part: BoundaryPart): part is HeldPart => part.element !== null;

const shownOf = (
  parts: readonly BoundaryPart[],
  { primitives }: BoundaryReading,
) => (primitives ? parts : parts.filter(isHeld));

export function BoundaryPicture({
  boundary,
  reading,
}: {
  boundary: Boundary;
  reading: BoundaryReading;
}) {
  return (
    <div className={pictureClass} data-part="boundary-picture">
      <Frame
        element={boundary.root}
        parts={shownOf(boundary.parts, reading)}
        behaviors={reading.behaviors ? boundary.behaviors : []}
        outside={reading.outside ? boundary.outside : []}
        level={0}
        reading={reading}
      />
    </div>
  );
}

function Frame({
  element,
  parts,
  behaviors,
  outside = [],
  level,
  reading,
  ...typed
}: Typed & {
  element: ExploredElement;
  parts: readonly BoundaryPart[];
  behaviors: readonly ExploredElement[];
  outside?: Boundary['outside'];
  level: number;
  reading: BoundaryReading;
}) {
  const standing = standingOf(element, reading);
  const fields = parts.filter((part) => !isHeld(part));
  return (
    <div className={classes.bounded}>
      {behaviors.length + outside.length > 0 && (
        <div className={classes.around}>
          {behaviors.length > 0 && (
            <ul
              className={classes.doors}
              aria-label={`Behaviors ${element.name} exposes`}
            >
              {behaviors.map((behavior) => (
                <li key={behavior.id}>
                  <Face element={behavior} reading={reading} shaped />
                </li>
              ))}
            </ul>
          )}
          {outside.length > 0 && (
            <ul className={classes.outside} aria-label="Outside the boundary">
              {outside.map(({ element: block, works }) => (
                <li key={block.id} className={classes.outsider}>
                  <span className={classes.work}>{works.join(' · ')}</span>
                  <Face element={block} reading={reading} shaped />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div
        className={`${frameClass} ${classes.held}`}
        data-part="frame"
        data-tone={level % 2 === 1 ? 'sunk' : undefined}
        {...standing}
      >
        {standing['data-shape'] === 'bevel' && <BevelFace />}
        <Face element={element} reading={reading} {...typed} />
        {parts.length > 0 && (
          <ul className={classes.parts} aria-label={`State of ${element.name}`}>
            {fields.length > 0 && (
              <li>
                <SlotFields slots={fields.map(({ slot }) => slot)} />
              </li>
            )}
            {parts.filter(isHeld).map((part) => (
              <li key={part.slot.name} className={classes.part}>
                <span className={classes.slot}>{part.slot.name}</span>
                <Held part={part} level={level + 1} reading={reading} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Held({
  part,
  level,
  reading,
}: {
  part: HeldPart;
  level: number;
  reading: BoundaryReading;
}) {
  const inside = shownOf(part.parts, reading);
  const exposed = reading.behaviors ? part.behaviors : [];
  const holds = inside.length + exposed.length > 0;
  const typed = { cardinality: part.slot.cardinality, module: part.module };
  return holds && level < reading.depth ? (
    <Frame
      element={part.element}
      parts={inside}
      behaviors={exposed}
      level={level}
      reading={reading}
      {...typed}
    />
  ) : (
    <Face
      element={part.element}
      reading={reading}
      shaped
      folded={holds}
      {...typed}
    />
  );
}
