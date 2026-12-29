import { homedir } from 'node:os';
import { join } from 'node:path';

const MACHINE_DIR_NAME = '.noesis';

export class MachineDir {
  readonly home: string;
  readonly path: string;

  constructor(home: string = homedir()) {
    this.home = home;
    this.path = join(home, MACHINE_DIR_NAME);
  }

  resolve(...segments: string[]): string {
    return join(this.path, ...segments);
  }
}
