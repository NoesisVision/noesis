import type { SystemModel } from './system-model';
import type { SystemModelId } from './system-model-id';

export interface SystemModelsRepository {
  get(id: SystemModelId): Promise<SystemModel | null>;

  list(): Promise<SystemModel[]>;

  findNewest(): Promise<SystemModel | null>;

  save(model: SystemModel): Promise<void>;
}

export type SystemModelsReader = Pick<
  SystemModelsRepository,
  'get' | 'list' | 'findNewest'
>;
