import { z } from 'zod';
import type { Handler } from '#backend/app/handler';
import { NotFoundError } from '#backend/app/not-found-error';
import type { SystemModel } from './system-model';
import { SystemModelId } from './system-model-id';
import type { SystemModelsReader } from './system-models.repository';

export const FindSystemModel = z.object({ id: SystemModelId });
export type FindSystemModel = z.infer<typeof FindSystemModel>;

export type FindSystemModelHandler = Handler<FindSystemModel, SystemModel>;

export function findSystemModelHandler(
  systemModels: SystemModelsReader,
): FindSystemModelHandler {
  return {
    handle: async ({ id }) => {
      const found = await systemModels.get(id);
      if (found === null) throw new NotFoundError('system model', id);
      return found;
    },
  };
}
