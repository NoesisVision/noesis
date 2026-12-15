import { cp, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const args = process.argv.slice(2);
const after = (flag: string): string | undefined => {
  const at = args.indexOf(flag);
  return at === -1 ? undefined : args[at + 1];
};

const out = after('--out');
if (out === undefined) {
  console.error('fake-parse-csharp: no --out');
  process.exit(1);
}
await mkdir(out, { recursive: true });
const record = after('--record');
if (record !== undefined) await writeFile(record, JSON.stringify(args));

const exitCode = Number(after('--fail') ?? '0');
if (exitCode !== 0) {
  console.error('fake-parse-csharp: failing as asked');
  process.exit(exitCode);
}
const golden = after('--golden');
if (golden !== undefined) {
  await cp(golden, join(out, 'code-model', 'csharp'), { recursive: true });
}
console.log(`fake-parse-csharp: wrote ${out}`);
