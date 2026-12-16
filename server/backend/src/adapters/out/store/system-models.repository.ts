import { SystemModel } from '#backend/app/system-model/system-model';
import type { SystemModelId } from '#backend/app/system-model/system-model-id';
import type { SystemModelsRepository } from '#backend/app/system-model/system-models.repository';
import {
  JsonCollection,
  nameFromContent,
} from '#backend/platform/files/json-collection';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

const FILE_NAME =
  /^(\d{4}-\d{2}-\d{2}_\d{2}-\d{2})_([0-9a-f]{4,40}|uncommitted)\.json$/;
const NO_COMMIT = 'uncommitted';

export class SystemModelsFileRepository implements SystemModelsRepository {
  private readonly models: JsonCollection<SystemModel>;

  constructor(noesis: NoesisDir) {
    this.models = new JsonCollection(
      SystemModel,
      noesis.resolve('graph', 'system-models'),
      nameFromContent(FILE_NAME, fileNameOf),
    );
  }

  get(id: SystemModelId): Promise<SystemModel | null> {
    return this.models.get(id);
  }

  list(): Promise<SystemModel[]> {
    return this.models.list();
  }

  async findNewest(): Promise<SystemModel | null> {
    const names = await this.models.names();
    const latest = names.map(minuteOf).at(-1);
    if (latest === undefined) return null;
    const ofLatest = names.filter((name) => minuteOf(name) === latest);
    return (await this.models.readAll(ofLatest)).at(-1) ?? null;
  }

  save(model: SystemModel): Promise<void> {
    return this.models.save(model);
  }
}

function fileNameOf(model: SystemModel): string {
  const scannedAt = new Date(model.scanned_at);
  if (Number.isNaN(scannedAt.getTime())) {
    throw new Error(
      `System model ${model.id} has no valid scan time: ${model.scanned_at}`,
    );
  }
  const minute = scannedAt
    .toISOString()
    .slice(0, 16)
    .replace('T', '_')
    .replace(':', '-');
  return `${minute}_${model.commit ?? NO_COMMIT}.json`;
}

function minuteOf(name: string): string {
  return FILE_NAME.exec(name)?.[1] ?? '';
}
