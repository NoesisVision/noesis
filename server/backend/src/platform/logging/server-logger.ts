import { getLogger, type Logger } from '@logtape/logtape';

export const ROOT_CATEGORY = 'noesis';

export function serverLogger(...segments: string[]): Logger {
  return getLogger([ROOT_CATEGORY, 'server', ...segments]);
}
