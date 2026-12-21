export type GraphPart = 'changes' | 'system-models' | 'views';

export type GraphChangeListener = (part: GraphPart) => void;

export interface GraphChanges {
  follow(listener: GraphChangeListener): () => void;
}
