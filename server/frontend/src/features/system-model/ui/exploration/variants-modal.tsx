import { useMemo, useState } from 'react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { SideList } from '#/shared/ui/side-list.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { CallIndex } from '../../call-sequence.ts';
import type { GovernedRules } from '../../governed-rules.ts';
import type {
  Exploration,
  ExploredElement,
} from '../../system-model-exploration.ts';
import { type Families, variantsOf } from '../../variants.ts';
import { useDiagramTrail } from './diagram-trail.tsx';
import type { ExploredDesign } from './in-hand-panel.tsx';
import { PictureDialog } from './picture-dialog.tsx';
import { VariantsPicture } from './variants-picture.tsx';

const variantsWord = (count: number) =>
  `${count} variant${count === 1 ? '' : 's'}`;

const moduleWord = (module: ExploredElement | undefined) =>
  module === undefined ? null : `in ${module.name}`;

export function VariantsModal({
  id,
  from,
  families,
  exploration,
  calls,
  rules,
  elements,
  model,
  design,
  onShowOnExploration,
  onClose,
}: {
  id: string;
  from: string;
  families: Families;
  exploration: Exploration;
  calls: CallIndex;
  rules: GovernedRules;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const { onMove } = useDiagramTrail();
  const [listed, setListed] = useState(true);
  const variants = useMemo(
    () => variantsOf(exploration, calls, elements, id),
    [exploration, calls, elements, id],
  );
  const drawn = variants?.variants.some(({ element }) => element.id === from);
  return (
    <PictureDialog
      stop={{ kind: 'variants', id }}
      name={`Variants of ${elements.get(id)?.name ?? id}`}
      opened={drawn === true ? from : null}
      shape=""
      elements={elements}
      model={model}
      design={design}
      onShowOnExploration={onShowOnExploration}
      onClose={onClose}
      side={
        families.listed.length > 1 && (
          <SideList
            title="Families"
            entries={families.listed.map(
              ({ contract, variants: count, below }) => ({
                id: contract.id,
                name: contract.name,
                icon: (
                  <KindIcon
                    kind={contract.kind}
                    pattern={contract.pattern}
                    size={16}
                  />
                ),
                note: [
                  variantsWord(count),
                  below === 0 ? null : `${below} below`,
                  moduleWord(elements.get(contract.container ?? '')),
                ]
                  .filter((word) => word !== null)
                  .join(' · '),
              }),
            )}
            picked={id}
            onPick={onMove}
            expanded={listed}
            onToggle={() => setListed((shown) => !shown)}
          />
        )
      }
    >
      {(reading) =>
        variants !== null && (
          <VariantsPicture
            variants={variants}
            reading={{ ...reading, rules }}
          />
        )
      }
    </PictureDialog>
  );
}
