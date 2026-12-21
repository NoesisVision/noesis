import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { createUiApp } from '#backend/adapters/in/ui/ui.routes';
import type { ProjectFolder } from '#backend/app/projects/projects';
import { type TestNoesis, testNoesis } from './test-noesis';

let t: TestNoesis;
let app: ReturnType<typeof createUiApp>;

beforeEach(async () => {
  t = await testNoesis();
  app = createUiApp(t);
});

afterEach(() => t.cleanup());

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

const until = async (done: () => boolean) => {
  for (let tries = 0; tries < 100 && !done(); tries += 1) await Bun.sleep(5);
};

const folder = (root: string, more: Partial<ProjectFolder> = {}) => ({
  root,
  name: root.split('/').at(-1) ?? root,
  gitCheckout: true,
  hasNoesis: false,
  scanning: 'missing' as const,
  stack: 'java' as const,
  ...more,
});

describe('the projects a person can open', () => {
  it('lists this project first, then the running and remembered ones, newest first', async () => {
    t.launcher.remembered = [
      {
        root: '/code/qdoc',
        name: 'qdoc',
        lastOpenedAt: '2026-12-01T10:00:00.000Z',
      },
      {
        root: '/code/old',
        name: 'old',
        lastOpenedAt: '2026-11-01T10:00:00.000Z',
      },
    ];
    t.launcher.serving = [
      {
        root: t.root,
        name: 'here',
        port: 4001,
        pid: 11,
        startedBy: 'claude-code',
        startedAt: '2026-12-21T09:00:00.000Z',
      },
      {
        root: '/code/old',
        name: 'old',
        port: 4002,
        pid: 12,
        startedBy: 'launcher',
        startedAt: '2026-12-21T09:00:00.000Z',
      },
    ];
    const response = await app.request('/projects');
    const { projects } = (await response.json()) as {
      projects: { root: string; here: boolean; server: unknown }[];
    };
    expect(projects.map(({ root, here }) => [root, here])).toEqual([
      [t.root, true],
      ['/code/qdoc', false],
      ['/code/old', false],
    ]);
    expect(projects[2]?.server).toEqual({
      url: 'http://localhost:4002/',
      startedBy: 'launcher',
    });
    expect(projects[1]?.server).toBeNull();
  });

  it('links a project to the server its page runs on, not to the one inside its agent session', async () => {
    t.launcher.known.set('/code/qdoc', folder('/code/qdoc'));
    const page = {
      root: '/code/qdoc',
      name: 'qdoc',
      port: 4002,
      pid: 12,
      startedBy: 'launcher' as const,
      startedAt: '2026-12-21T09:00:00.000Z',
    };
    t.launcher.serving = [
      page,
      { ...page, port: 4003, pid: 13, startedBy: 'claude-code' },
    ];
    const response = await app.request('/projects');
    const { projects } = (await response.json()) as {
      projects: { root: string; server: { url: string } | null }[];
    };
    expect(
      projects.find(({ root }) => root === '/code/qdoc')?.server?.url,
    ).toBe('http://localhost:4002/');
    const opened = await app.request(
      '/projects/open',
      post({ path: '/code/qdoc' }),
    );
    expect(await opened.json()).toEqual({
      opened: { ok: true, url: 'http://localhost:4002/', here: false },
    });
  });

  it('starts one server for a project opened twice at once', async () => {
    t.launcher.known.set('/code/payments', folder('/code/payments'));
    const open = () =>
      app.request('/projects/open', post({ path: '/code/payments' }));
    const answers = await Promise.all([open(), open()]);
    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    expect(t.launcher.started).toEqual(['/code/payments']);
  });

  it('checks a path as it is typed', async () => {
    t.launcher.known.set('/code/payments', folder('/code/payments'));
    t.launcher.known.set(
      '/tmp/plain',
      folder('/tmp/plain', { gitCheckout: false }),
    );
    const check = async (path: string) =>
      (
        (await (
          await app.request('/projects/check', post({ path }))
        ).json()) as {
          checked: unknown;
        }
      ).checked;

    expect(await check('code/payments')).toEqual({
      ok: false,
      problem: 'not_absolute',
    });
    expect(await check('/nowhere')).toEqual({
      ok: false,
      problem: 'not_a_folder',
    });
    expect(await check('/tmp/plain')).toEqual({
      ok: false,
      problem: 'not_a_project',
    });
    expect(await check('/code/payments')).toEqual({
      ok: true,
      project: folder('/code/payments'),
    });
  });

  it('lists the folders of one folder for the picker, and says when there is none', async () => {
    t.launcher.listings.set('/home/me', {
      path: '/home/me',
      parent: '/home',
      folders: [{ name: 'code', path: '/home/me/code', kind: 'plain' }],
      more: false,
    });
    const home = await app.request('/projects/folders', post({}));
    expect(
      ((await home.json()) as { listing: { path: string } }).listing.path,
    ).toBe('/home/me');
    const missing = await app.request(
      '/projects/folders',
      post({ path: '/gone' }),
    );
    expect(missing.status).toBe(404);
  });

  it('opens a project on the server already running for it, or starts one, and remembers it', async () => {
    t.launcher.known.set('/code/payments', folder('/code/payments'));
    t.launcher.known.set('/code/qdoc', folder('/code/qdoc'));
    t.launcher.serving = [
      {
        root: '/code/qdoc',
        name: 'qdoc',
        port: 4321,
        pid: 21,
        startedBy: 'terminal',
        startedAt: '2026-12-21T09:00:00.000Z',
      },
    ];
    const open = async (path: string) =>
      (
        (await (
          await app.request('/projects/open', post({ path }))
        ).json()) as {
          opened: unknown;
        }
      ).opened;

    expect(await open('/code/qdoc')).toEqual({
      ok: true,
      url: 'http://localhost:4321/',
      here: false,
    });
    expect(t.launcher.started).toEqual([]);
    expect(await open('/code/payments')).toEqual({
      ok: true,
      url: 'http://localhost:4101/',
      here: false,
    });
    expect(t.launcher.started).toEqual(['/code/payments']);
    expect(t.launcher.remembered.map(({ root }) => root)).toEqual([
      '/code/payments',
      '/code/qdoc',
    ]);
    expect(await open('/nowhere')).toEqual({
      ok: false,
      problem: 'not_a_folder',
    });
  });
});

describe('the page following changes', () => {
  it('does not count a tab that left before its stream opened', async () => {
    const gone = new AbortController();
    gone.abort();
    await app.request('/events', { signal: gone.signal });
    await until(() => t.launcher.tabs === 0);
    expect(t.launcher.tabs).toBe(0);
  });

  it('counts a tab while its event stream is open', async () => {
    const server = Bun.serve({ port: 0, fetch: app.fetch });
    const leaving = new AbortController();
    try {
      const response = await fetch(`${server.url}events`, {
        signal: leaving.signal,
      });
      expect(response.headers.get('content-type')).toContain(
        'text/event-stream',
      );
      await response.body?.getReader().read();
      await until(() => t.launcher.tabs === 1);
      expect(t.launcher.tabs).toBe(1);
      leaving.abort();
      await until(() => t.launcher.tabs === 0);
      expect(t.launcher.tabs).toBe(0);
    } finally {
      await server.stop(true);
    }
  });
});
