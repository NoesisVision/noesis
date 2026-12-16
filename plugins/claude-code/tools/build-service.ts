import { spawnSync } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serviceRoot = fileURLToPath(
  new URL('../../../server/backend/', import.meta.url),
);
const destination = fileURLToPath(new URL('../server/', import.meta.url));

const SHIPPED = ['main.js', 'ui'];

const build = spawnSync(process.execPath, ['run', 'build'], {
  cwd: serviceRoot,
  encoding: 'utf8',
});
if (build.status !== 0) {
  throw new Error(`the service did not build:\n${build.stderr}`);
}
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const entry of SHIPPED) {
  await cp(join(serviceRoot, 'dist', entry), join(destination, entry), {
    recursive: true,
  });
}
console.log('built the service into server/');
