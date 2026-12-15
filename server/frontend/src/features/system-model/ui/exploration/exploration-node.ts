import { type Node } from '@xyflow/react';
import type { PlacedElement } from './layout-exploration.ts';

export type ExplorationNode = Node<{
  placed: PlacedElement;
  leaving?: boolean;
}>;
