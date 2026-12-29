import type { LogLevel } from '@logtape/logtape';
import { z } from 'zod';
import {
  DEFAULT_LOG_LEVEL,
  parseLogLevel,
} from '#backend/platform/logging/logging';

const envSchema = z.object({
  NOESIS_ROOT: z.string().min(1).optional(),
  NOESIS_OPEN_BROWSER: z.string().optional(),
  NOESIS_MODE: z.enum(['ui']).optional(),
  PORT: z.coerce.number().int().min(0).max(65535).default(0),
  NOESIS_LOG_LEVEL: z.string().optional(),
});

export interface ServerConfig {
  root: string | undefined;
  openBrowser: boolean;
  uiOnly: boolean;
  port: number;
  logLevel: LogLevel;
}

export type ConfigResult =
  | { ok: true; config: ServerConfig }
  | { ok: false; message: string };

export function parseServerConfig(env: NodeJS.ProcessEnv): ConfigResult {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    return {
      ok: false,
      message: `Invalid server configuration:\n${z.prettifyError(parsed.error)}`,
    };
  }
  return {
    ok: true,
    config: {
      root: parsed.data.NOESIS_ROOT,
      openBrowser: parsed.data.NOESIS_OPEN_BROWSER !== '0',
      uiOnly: parsed.data.NOESIS_MODE === 'ui',
      port: parsed.data.PORT,
      logLevel:
        parsed.data.NOESIS_LOG_LEVEL === undefined
          ? DEFAULT_LOG_LEVEL
          : parseLogLevel(parsed.data.NOESIS_LOG_LEVEL),
    },
  };
}

export function loadServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const result = parseServerConfig(env);
  if (!result.ok) {
    console.error(`[config] ${result.message}`);
    process.exit(1);
  }
  return result.config;
}
