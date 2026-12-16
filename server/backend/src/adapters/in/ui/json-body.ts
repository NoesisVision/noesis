import { flattenErrors, sValidator } from '@hono/standard-validator';
import { bodyLimit } from 'hono/body-limit';
import type { z } from 'zod';
import { MAX_WORKING_FILE_BYTES } from '#backend/platform/files/working-file-limit';
import { errorAnswer } from './error-body';

export function jsonBody<T extends z.ZodType>(schema: T) {
  return sValidator('json', schema, (result, c) => {
    if (result.success) return;
    return errorAnswer(c, {
      error: 'invalid_body',
      issues: flattenErrors(result.error),
    });
  });
}

export const workingFileLimit = bodyLimit({
  maxSize: MAX_WORKING_FILE_BYTES,
  onError: (c) =>
    errorAnswer(c, {
      error: 'payload_too_large',
      limit: MAX_WORKING_FILE_BYTES,
    }),
});
