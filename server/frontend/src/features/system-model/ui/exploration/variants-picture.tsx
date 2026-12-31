import type { Outsider, Variant, Variants } from '../../variants.ts';
import {
  BehaviorFace,
  Face,
  frameClass,
  noteClass,
  pictureClass,
  type RuledReading,
  SlotFields,
  standingOf,
} from './picture-face.tsx';
import classes from './variants.module.css';

export function VariantsPicture({
  variants,
  reading,
}: {
  variants: Variants;
  reading: RuledReading;
}) {
  const { contract } = variants;
  return (
    <div
      className={`${pictureClass} ${classes.variants}`}
      data-part="variants-picture"
      data-width="free"
    >
      <div className={classes.around}>
        <Outsiders
          word="Used by"
          none="Nothing in the model takes or calls it"
          of={variants.usedBy}
          reading={reading}
        />
        <div
          className={`${frameClass} ${classes.contract}`}
          data-part="frame"
          {...standingOf(contract, reading)}
        >
          <Face element={contract} reading={reading} />
          <ul
            className={classes.asked}
            aria-label={`Behaviors of ${contract.name}`}
          >
            {variants.behaviors.map((behavior) => (
              <li key={behavior.id}>
                <BehaviorFace behavior={behavior} reading={reading} />
              </li>
            ))}
          </ul>
        </div>
        <Outsiders
          word="Chosen by"
          none="Nothing in the model returns it"
          of={variants.chosenBy}
          reading={reading}
        />
      </div>
      <table className={classes.table}>
        <caption className={noteClass}>
          How each variant of {contract.name} fulfils it
        </caption>
        <thead>
          <tr>
            <th scope="col">Variant</th>
            {variants.behaviors.map((behavior) => (
              <th key={behavior.id} scope="col">
                {behavior.name}
              </th>
            ))}
            <th scope="col">Also has</th>
          </tr>
        </thead>
        <tbody>
          {variants.variants.map((variant) => (
            <Row key={variant.element.id} variant={variant} reading={reading} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Outsiders({
  word,
  none,
  of,
  reading,
}: {
  word: string;
  none: string;
  of: readonly Outsider[];
  reading: RuledReading;
}) {
  return (
    <section className={classes.outsiders} aria-label={word}>
      <p className={classes.zone}>{word}</p>
      {of.length === 0 ? (
        <p className={noteClass}>{none}</p>
      ) : (
        <ul className={classes.runs}>
          {of.map(({ behavior, holder }) => (
            <li key={behavior.id}>
              <BehaviorFace
                behavior={behavior}
                holder={holder}
                reading={reading}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Row({
  variant,
  reading,
}: {
  variant: Variant;
  reading: RuledReading;
}) {
  const { element, depth } = variant;
  const more = [
    { word: 'Adds', of: variant.adds },
    { word: 'Calls', of: variant.calls },
    { word: 'Also is', of: variant.alsoExtends },
  ].filter(({ of }) => of.length > 0);
  return (
    <tr>
      <th scope="row" data-below={depth > 0 || undefined}>
        <Face element={element} reading={reading} shaped />
      </th>
      {variant.fulfils.map(({ own, from }, at) => (
        <td key={at}>
          {own === undefined ? (
            <span className={noteClass}>from {from.name}</span>
          ) : (
            <BehaviorFace behavior={own} reading={reading} />
          )}
        </td>
      ))}
      <td>
        <div className={classes.also}>
          {variant.state.length > 0 && <SlotFields slots={variant.state} />}
          {more.length > 0 && (
            <dl className={classes.more}>
              {more.map(({ word, of }) => (
                <div key={word}>
                  <dt className={noteClass}>{word}</dt>
                  {of.map((each) => (
                    <dd key={each.id}>
                      <Face element={each} reading={reading} shaped />
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          )}
        </div>
      </td>
    </tr>
  );
}
