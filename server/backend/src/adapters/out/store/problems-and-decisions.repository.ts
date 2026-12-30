import { ProblemsAndDecisions } from '#backend/app/problems-and-decisions/problems-and-decisions';
import type { ProblemsAndDecisionsRepository } from '#backend/app/problems-and-decisions/problems-and-decisions.repository';
import {
  JsonFileError,
  readJsonFile,
  writeJsonFile,
} from '#backend/platform/files/json-file';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

export const PROBLEMS_AND_DECISIONS_FILE = 'problems-and-decisions.json';

export class ProblemsAndDecisionsFileRepository implements ProblemsAndDecisionsRepository {
  private readonly path: string;
  private updating: Promise<void> = Promise.resolve();

  constructor(noesis: NoesisDir) {
    this.path = noesis.resolve('graph', PROBLEMS_AND_DECISIONS_FILE);
  }

  async get(): Promise<ProblemsAndDecisions> {
    if (!(await Bun.file(this.path).exists()))
      return ProblemsAndDecisions.none();
    const known = await readJsonFile(this.path, ProblemsAndDecisions);
    if (known.isErr()) throw new JsonFileError(this.path, known.error);
    return known.value;
  }

  update(
    revise: (known: ProblemsAndDecisions) => ProblemsAndDecisions,
  ): Promise<void> {
    const update = this.updating.then(async () => {
      const known = await this.get();
      const revised = revise(known);
      if (!Bun.deepEquals(known, revised))
        writeJsonFile(this.path, ProblemsAndDecisions, revised);
    });
    this.updating = update.catch(() => undefined);
    return update;
  }
}
