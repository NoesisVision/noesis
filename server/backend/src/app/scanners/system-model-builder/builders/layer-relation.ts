import type { Layers } from './layer';
import type { RelationOf } from './relation';

export function layerRelationsOf(
  layers: Layers,
): RelationOf<'layer_contains_block'>[] {
  return [...layers.layerOfBlock].map(([block, layer]) => ({
    kind: 'layer_contains_block',
    from: layer,
    to: block,
  }));
}
