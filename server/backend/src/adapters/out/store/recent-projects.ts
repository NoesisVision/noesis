import { z } from 'zod';
import type { Clock } from '#backend/app/clock';
import {
  RecentProject,
  type RecentProjects,
} from '#backend/app/projects/projects';
import { readJsonFile, writeJsonFile } from '#backend/platform/files/json-file';
import type { MachineDir } from '#backend/platform/files/machine-dir';

const KEPT = 20;

const RecentProjectsFile = z.object({
  projects: z.array(RecentProject).default([]),
});

export class FileRecentProjects implements RecentProjects {
  private readonly path: string;
  private readonly clock: Clock;

  constructor(machine: MachineDir, clock: Clock) {
    this.path = machine.resolve('projects.json');
    this.clock = clock;
  }

  async list(): Promise<RecentProject[]> {
    if (!(await Bun.file(this.path).exists())) return [];
    const read = await readJsonFile(this.path, RecentProjectsFile);
    return read.isOk() ? read.value.projects : [];
  }

  async remember(project: { root: string; name: string }): Promise<void> {
    const others = (await this.list()).filter(
      ({ root }) => root !== project.root,
    );
    const projects = [
      { ...project, lastOpenedAt: this.clock.now() },
      ...others,
    ].slice(0, KEPT);
    writeJsonFile(this.path, RecentProjectsFile, { projects });
  }
}
