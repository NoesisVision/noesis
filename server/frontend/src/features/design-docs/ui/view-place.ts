import type { SelectSource } from '#/features/design-docs/ui/model-tree/use-model-tree.ts';

export interface ViewPlace {
  selected: string | null;
  query: string;
  onSelect: (path: string, source: SelectSource) => void;
  onQuery: (query: string) => void;
}
