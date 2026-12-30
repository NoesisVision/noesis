import type { DesignBuffer } from './design-buffer';

export interface DesignBufferRepository {
  get(): Promise<DesignBuffer>;

  save(buffer: DesignBuffer): Promise<void>;
}

export type DesignBufferReader = Pick<DesignBufferRepository, 'get'>;
