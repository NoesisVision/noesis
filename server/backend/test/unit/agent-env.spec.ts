import { describe, expect, it } from 'bun:test';
import { agentEnvOf } from '#backend/boot/agent';

describe('the environment of the page’s own agent session', () => {
  it('leaves out what makes a server the launcher’s, so the plugin’s server inside serves MCP', () => {
    const env = agentEnvOf(
      {
        HOME: '/Users/me',
        PATH: '/usr/bin',
        NOESIS_MODE: 'ui',
        PORT: '0',
        NOESIS_ROOT: '/code/payments',
      },
      '/repo/server/backend/src/main.ts',
    );
    expect(env).toEqual({
      HOME: '/Users/me',
      PATH: '/usr/bin',
      NOESIS_ROOT: '/code/payments',
      NOESIS_OPEN_BROWSER: '0',
      NOESIS_SERVICE_ENTRY: '/repo/server/backend/src/main.ts',
    });
    expect(agentEnvOf({ HOME: '/h' }, null)).toEqual({
      HOME: '/h',
      NOESIS_OPEN_BROWSER: '0',
    });
  });
});
