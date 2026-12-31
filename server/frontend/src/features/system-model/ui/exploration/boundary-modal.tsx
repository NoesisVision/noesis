import { useMemo, useState } from 'react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { Checkbox } from '#/shared/design-system/checkbox.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { SideList } from '#/shared/ui/side-list.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { boundaryOf } from '../../boundary.ts';
import type {
  Exploration,
  ExploredElement,
} from '../../system-model-exploration.ts';
import { BoundaryPicture } from './boundary-picture.tsx';
import { useDiagramTrail } from './diagram-trail.tsx';
import type { ExploredDesign } from './in-hand-panel.tsx';
import { PictureDialog } from './picture-dialog.tsx';

const DEPTHS = [
  { value: '1', label: '1', depth: 1 },
  { value: '2', label: '2', depth: 2 },
  { value: 'all', label: 'All', depth: Infinity },
] as const;

export function BoundaryModal({
  id,
  from,
  roots,
  exploration,
  elements,
  model,
  design,
  onShowOnExploration,
  onClose,
}: {
  id: string;
  from: string;
  roots: readonly string[];
  exploration: Exploration;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const { onMove } = useDiagramTrail();
  const [aggregatesShown, setAggregatesShown] = useState(true);
  const [depth, setDepth] = useState<(typeof DEPTHS)[number]['value']>('all');
  const [primitives, setPrimitives] = useState(true);
  const [behaviors, setBehaviors] = useState(true);
  const [outside, setOutside] = useState(true);
  const boundary = useMemo(
    () => boundaryOf(exploration, elements, id),
    [exploration, elements, id],
  );
  return (
    <PictureDialog
      stop={{ kind: 'boundary', id }}
      name={`Boundary of ${elements.get(id)?.name ?? id}`}
      opened={from === id ? null : from}
      shape={[depth, primitives, behaviors, outside].join()}
      elements={elements}
      model={model}
      design={design}
      onShowOnExploration={onShowOnExploration}
      onClose={onClose}
      toolbar={
        <>
          <Group gap={8} wrap="nowrap">
            <Text size="xs" fw={500} aria-hidden>
              Depth
            </Text>
            <SegmentedControl
              size="xs"
              aria-label="Depth"
              value={depth}
              onChange={(value) =>
                setDepth(
                  DEPTHS.find((each) => each.value === value)?.value ?? depth,
                )
              }
              data={DEPTHS.map(({ value, label }) => ({ value, label }))}
            />
          </Group>
          <Checkbox
            size="xs"
            label="Primitives"
            checked={primitives}
            onChange={(event) => setPrimitives(event.currentTarget.checked)}
          />
          <Checkbox
            size="xs"
            label="Behaviors"
            checked={behaviors}
            onChange={(event) => setBehaviors(event.currentTarget.checked)}
          />
          <Checkbox
            size="xs"
            label="Outside the boundary"
            checked={outside}
            disabled={(boundary?.outside.length ?? 0) === 0}
            onChange={(event) => setOutside(event.currentTarget.checked)}
          />
        </>
      }
      side={
        roots.length > 1 && (
          <SideList
            title="Aggregates"
            entries={roots.map((aggregate) => {
              const element = elements.get(aggregate);
              const module = elements.get(element?.container ?? '');
              return {
                id: aggregate,
                name: element?.name ?? aggregate,
                icon: (
                  <KindIcon
                    kind="building_block"
                    pattern="aggregate"
                    size={16}
                  />
                ),
                note: module === undefined ? '' : `in ${module.name}`,
              };
            })}
            picked={id}
            onPick={onMove}
            expanded={aggregatesShown}
            onToggle={() => setAggregatesShown((shown) => !shown)}
          />
        )
      }
    >
      {(reading) =>
        boundary !== null && (
          <BoundaryPicture
            boundary={boundary}
            reading={{
              ...reading,
              depth:
                DEPTHS.find(({ value }) => value === depth)?.depth ?? Infinity,
              primitives,
              behaviors,
              outside,
            }}
          />
        )
      }
    </PictureDialog>
  );
}
