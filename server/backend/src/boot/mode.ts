import type { ServerStartedBy } from '#backend/app/projects/projects';
import type { ServerConfig } from '#backend/platform/config/config';

export function startedByOf(
  config: ServerConfig,
  stdinIsTerminal: boolean,
): ServerStartedBy {
  if (config.uiOnly) return 'launcher';
  return stdinIsTerminal ? 'terminal' : 'claude-code';
}
