import { IconBinoculars, IconPackage, IconStack2 } from '@tabler/icons-react';
import type { Slice } from '../../system-model-exploration.ts';

export const SLICE_ICONS = {
  layer: IconStack2,
  deployable_unit: IconPackage,
  view: IconBinoculars,
} as const satisfies Record<Slice['kind'], unknown>;
