import { describe, expect, it } from 'bun:test';
import { startedByOf } from '#backend/boot/mode';
import { parseServerConfig } from '#backend/platform/config/config';

describe('server configuration', () => {
  it('starts on a bare environment, leaving the root to the .git walk', () => {
    const result = parseServerConfig({});

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.root).toBe(undefined);
  });

  it('takes the repository root from the environment', () => {
    const result = parseServerConfig({ NOESIS_ROOT: '/work/repo' });

    expect(result.ok && result.config.root).toBe('/work/repo');
  });

  it('opens the browser unless NOESIS_OPEN_BROWSER=0, on an ephemeral port unless PORT is set', () => {
    expect(parseServerConfig({})).toMatchObject({
      config: { openBrowser: true, port: 0 },
    });
    expect(
      parseServerConfig({ NOESIS_OPEN_BROWSER: '0', PORT: '3000' }),
    ).toMatchObject({ config: { openBrowser: false, port: 3000 } });
    expect(parseServerConfig({ PORT: 'many' }).ok).toBe(false);
  });

  it('rejects an empty root rather than silently ignoring it', () => {
    const result = parseServerConfig({ NOESIS_ROOT: '' });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toContain('NOESIS_ROOT');
  });

  it('runs as the launcher’s server, without MCP, only under NOESIS_MODE=ui', () => {
    const config = (env: Record<string, string>) => {
      const result = parseServerConfig(env);
      if (!result.ok) throw new Error(result.message);
      return result.config;
    };
    expect(startedByOf(config({ NOESIS_MODE: 'ui' }), true)).toBe('launcher');
    expect(startedByOf(config({}), true)).toBe('terminal');
    expect(startedByOf(config({}), false)).toBe('claude-code');
    expect(parseServerConfig({ NOESIS_MODE: 'mcp' }).ok).toBe(false);
  });
});
