import { IconStack2 } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import {
  CanvasToolbar,
  ToolbarDivider,
  ToolbarOptions,
} from '#/shared/ui/canvas-toolbar.tsx';
import type { PlacedElement } from '../../architecture-outline.ts';
import type { TypeRing } from '../../building-block-types.ts';
import { BuildingBlockFilter } from './building-block-filter.tsx';

export interface Overlays {
  checks: boolean;
  rules: boolean;
  changes: boolean;
}

const OVERLAYS: { key: keyof Overlays; label: string }[] = [
  { key: 'changes', label: 'Changes' },
  { key: 'checks', label: 'Check markers' },
  { key: 'rules', label: 'Rule counts' },
];

export function DiagramToolbar({
  types,
  hiddenTypes,
  onHideTypes,
  overlays,
  onOverlays,
  unplaced,
  tools,
  children,
}: {
  types: TypeRing[];
  hiddenTypes: ReadonlySet<string>;
  onHideTypes: (hidden: ReadonlySet<string>) => void;
  overlays: Overlays;
  onOverlays: (overlays: Overlays) => void;
  unplaced: PlacedElement[];
  tools?: ReactNode;
  children: ReactNode;
}) {
  return (
    <CanvasToolbar
      end={children}
      note={
        unplaced.length > 0
          ? `Not drawn, as the design leaves their type as it is: ${unplaced.map(({ name }) => name).join(', ')}.`
          : undefined
      }
    >
      <BuildingBlockFilter
        rings={types}
        hidden={hiddenTypes}
        onHide={onHideTypes}
      />
      <ToolbarDivider />
      <ToolbarOptions
        label="Marks"
        icon={IconStack2}
        title="What is drawn over the cards"
        options={OVERLAYS.map(({ key, label }) => ({
          label,
          checked: overlays[key],
          onChange: (checked) => onOverlays({ ...overlays, [key]: checked }),
        }))}
      />
      {tools}
    </CanvasToolbar>
  );
}
