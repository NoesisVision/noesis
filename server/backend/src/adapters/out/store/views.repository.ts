import { Views, type ViewsShelf } from '#backend/app/views/views';
import type { ViewsRepository } from '#backend/app/views/views.repository';
import {
  JsonFileError,
  readJsonFile,
  writeJsonFile,
} from '#backend/platform/files/json-file';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

export class ViewsFileRepository implements ViewsRepository {
  constructor(private readonly noesis: NoesisDir) {}

  async get(shelf: ViewsShelf): Promise<Views> {
    const path = this.pathOf(shelf);
    if (!(await Bun.file(path).exists())) return Views.parse({});
    const views = await readJsonFile(path, Views);
    if (views.isErr()) throw new JsonFileError(path, views.error);
    return views.value;
  }

  async save(shelf: ViewsShelf, views: Views): Promise<void> {
    writeJsonFile(this.pathOf(shelf), Views, views);
  }

  private pathOf(shelf: ViewsShelf): string {
    return shelf === 'system-model'
      ? this.noesis.resolve('local', 'views.json')
      : this.noesis.resolve(
          'local',
          'design-doc-views',
          shelf.changeId,
          `${shelf.docId}.json`,
        );
  }
}
