import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { basename, join } from 'node:path';
import { createUiApp } from '#backend/adapters/in/ui/ui.routes';
import { type TestNoesis, testNoesis } from './test-noesis';

let t: TestNoesis;
let app: ReturnType<typeof createUiApp>;

beforeEach(async () => {
  t = await testNoesis();
  app = createUiApp(t);
});

afterEach(() => t.cleanup());

describe('ui project route', () => {
  it('names the project by its folder, before anything is scanned', async () => {
    const response = await app.request('/project');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      project: { name: basename(t.root), scanning: 'missing', stack: null },
    });
  });

  it('says which scanner the build files point to', async () => {
    t.launcher.known.set(t.root, {
      root: t.root,
      name: basename(t.root),
      gitCheckout: true,
      hasNoesis: true,
      scanning: 'missing',
      stack: 'java',
    });
    const response = await app.request('/project');
    expect(await response.json()).toMatchObject({
      project: { stack: 'java' },
    });
  });

  it('says once scanning is set up', async () => {
    await Bun.write(
      join(t.root, '.noesis/settings.json'),
      JSON.stringify({
        parser: { language: 'java', command: ['./mvnw', 'noesis:parse'] },
      }),
    );
    const response = await app.request('/project');
    expect(await response.json()).toMatchObject({
      project: { scanning: 'ready' },
    });
  });
});
