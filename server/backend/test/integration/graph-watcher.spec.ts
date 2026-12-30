import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GraphWatcher } from '#backend/adapters/out/store/graph-watcher';
import type { GraphPart } from '#backend/app/graph-changes';
import { Views } from '#backend/app/views/views';
import { writeJsonFile } from '#backend/platform/files/json-file';
import { NoesisDir } from '#backend/platform/files/noesis-dir';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'noesis-graph-watcher-'));
});

afterEach(() => rm(root, { recursive: true, force: true }));

const until = async (done: () => boolean) => {
  for (let tries = 0; tries < 200 && !done(); tries += 1) await Bun.sleep(10);
};

describe('GraphWatcher', () => {
  it('says once which part of the graph changed, after the writes settle', async () => {
    const noesis = new NoesisDir(root);
    const watcher = new GraphWatcher(noesis);
    const heard: GraphPart[] = [];
    const unfollow = watcher.follow((part) => heard.push(part));
    try {
      await Bun.sleep(50);
      const change = noesis.resolve('graph', 'changes', '2026-12-21-x');
      await mkdir(change, { recursive: true });
      await writeFile(join(change, 'change.json'), '{}');
      await writeFile(join(change, 'change.json'), '{"a":1}');
      await until(() => heard.length > 0);
      await Bun.sleep(200);
      expect(heard).toEqual(['changes']);

      await mkdir(noesis.resolve('graph', 'system-models'), {
        recursive: true,
      });
      await writeFile(noesis.resolve('graph', 'system-models', 'm.json'), '{}');
      await until(() => heard.length > 1);
      expect(heard.at(-1)).toBe('system-models');

      await writeFile(
        noesis.resolve('graph', 'problems-and-decisions.json'),
        '{}',
      );
      await until(() => heard.length > 2);
      expect(heard.at(-1)).toBe('system-models');
    } finally {
      unfollow();
    }
  });

  it('says the views changed when a views file is written, and nothing for other local files', async () => {
    const noesis = new NoesisDir(root);
    const watcher = new GraphWatcher(noesis);
    const heard: GraphPart[] = [];
    const unfollow = watcher.follow((part) => heard.push(part));
    try {
      await Bun.sleep(50);
      await writeFile(noesis.resolve('local', 'notes.txt'), 'x');
      await Bun.sleep(300);
      expect(heard).toEqual([]);
      writeJsonFile(noesis.resolve('local', 'views.json'), Views, {
        views: [],
        names: {},
      });
      await until(() => heard.length > 0);
      expect(heard).toEqual(['views']);
      writeJsonFile(
        noesis.resolve('local', 'design-doc-views', 'c', 'd.json'),
        Views,
        { views: [], names: {} },
      );
      await until(() => heard.length > 1);
      expect(heard).toEqual(['views', 'views']);
    } finally {
      unfollow();
    }
  });
});
