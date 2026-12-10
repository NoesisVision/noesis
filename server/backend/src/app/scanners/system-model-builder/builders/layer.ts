import { type BuildingBlockId, LayerId } from '#backend/app/element-id';
import type { ScannedLayer } from '#backend/app/system-model/system-model';
import { LayerPlacement } from '../queries/layer-placement';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';

export interface Layers {
  readonly records: readonly ScannedLayer[];
  readonly layerOfBlock: ReadonlyMap<BuildingBlockId, LayerId>;
}

export function layersOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): Layers {
  const placement = new LayerPlacement(context.code, context.diagnostics);
  const records = new Map<LayerId, ScannedLayer>();
  const layerOfBlock = new Map<BuildingBlockId, LayerId>();
  for (const { id: block, nodes } of blocks.found) {
    for (const type of nodes) {
      const placed = placement.placedLayerOf(type);
      if (placed === null) continue;
      const id = LayerId.of(placed.name);
      layerOfBlock.set(block, id);
      records.set(id, { id, ...placed, definition: null });
    }
  }
  return { records: [...records.values()], layerOfBlock };
}
