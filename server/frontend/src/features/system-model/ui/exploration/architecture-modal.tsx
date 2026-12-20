import { useMemo, useState } from 'react';
import {
  ArchitectureDiagram,
  architectureOf,
  buildingBlockTypesOf,
  focusOf,
  layoutArchitecture,
  moduleArchitectureOf,
  withoutTypes,
} from '#/features/design-docs/architecture-reader.ts';
import { Text } from '#/shared/design-system/text.tsx';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import { MermaidViewer } from '#/shared/ui/mermaid-viewer.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import {
  type ExploredElement,
  kindWordOf,
} from '../../system-model-exploration.ts';
import { type ExploredDesign, InHandPanel } from './in-hand-panel.tsx';
import classes from './exploration.module.css';

const NOTHING_HIDDEN: ReadonlySet<string> = new Set();

export function ArchitectureModal({
  id,
  elements,
  model,
  design,
  onClose,
}: {
  id: string;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  onClose: () => void;
}) {
  const outline = useMemo(
    () => moduleArchitectureOf(architectureOf(model), id),
    [model, id],
  );
  const types = useMemo(
    () => buildingBlockTypesOf(outline.hexagons),
    [outline],
  );
  const [hiddenTypes, setHiddenTypes] = useState(NOTHING_HIDDEN);
  const layout = useMemo(
    () => layoutArchitecture(withoutTypes(outline.hexagons, hiddenTypes)),
    [outline, hiddenTypes],
  );
  const [readId, setReadId] = useState<string | null>(null);
  const [centred, setCentred] = useState<{ id: string } | null>(null);
  const focus = useMemo(
    () =>
      focusOf(
        readId === null ? null : { kind: 'element', id: readId },
        layout.nodes,
      ),
    [readId, layout],
  );
  const { folded, fold, unfold } = useDetailsFold(readId);
  const read = readId === null ? undefined : elements.get(readId);
  const name = `Architecture of ${elements.get(id)?.name ?? id}`;
  return (
    <MermaidViewer
      name={name}
      opened
      onClose={onClose}
      closeOnEscape={readId === null}
    >
      {outline.hexagons.length === 0 ? (
        <Text c="dimmed">
          Nothing in this module is drawn on the architecture: it has no
          building blocks of a known type.
        </Text>
      ) : (
        <div className={classes.architectureBody}>
          <ArchitectureDiagram
            outline={outline}
            layout={layout}
            focus={focus}
            onSelectElement={setReadId}
            centred={centred}
            legend={false}
            onClear={readId === null ? undefined : () => setReadId(null)}
            selection={
              read === undefined ? null : (
                <DetailsDock
                  folded={folded}
                  onUnfold={unfold}
                  subject={read.name}
                >
                  <InHandPanel
                    key={read.id}
                    id={read.id}
                    model={model}
                    design={design}
                    eyebrow={kindWordOf(read)}
                    title={read.name}
                    onSelectElement={(picked) => {
                      setReadId(picked);
                      setCentred({ id: picked });
                    }}
                    onMinimize={fold}
                  />
                </DetailsDock>
              )
            }
            types={types}
            hiddenTypes={hiddenTypes}
            onHideTypes={setHiddenTypes}
          />
        </div>
      )}
    </MermaidViewer>
  );
}
