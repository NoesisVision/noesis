import type { CallToolResult } from '@modelcontextprotocol/server';
import { type ZodType, z } from 'zod';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import { ChangeId } from '#backend/app/changes/change-id';
import { LIST_CHANGES } from '../tool-names';
import { failure } from '../tool-result';

export function workingFilePath(
  files: SessionFiles,
  subject: string,
  fileShape: string,
) {
  return z
    .string()
    .describe(
      `Path to a JSON working file holding the ${subject}: ${fileShape} Write it yourself into this session's scratch directory, ${files.dir}, which is deleted when the session ends; any path under .noesis/sessions/ is accepted. The ${subject} never travels in this call.`,
    );
}

export function inChangeInput(
  files: SessionFiles,
  subject: string,
  fileShape: string,
) {
  return z
    .object({
      change: ChangeId.describe(
        `The id of the change the ${subject} belongs to, as ${LIST_CHANGES} lists it, e.g. "2026-09-24-payment-retry".`,
      ),
      path: workingFilePath(files, subject, fileShape),
    })
    .describe(`The change the ${subject} is in, and where it is written.`);
}

export const NO_ID =
  'Leave "id" out: the server mints it when it creates the entity and answers with it.';

export async function fromWorkingFile<T>(
  files: SessionFiles,
  schema: ZodType<T>,
  subject: string,
  path: string,
  run: (value: T) => Promise<CallToolResult>,
): Promise<CallToolResult> {
  const file = await files.read(schema, path);
  if (file.isErr()) {
    return failure(`Could not read the ${subject}:\n${file.error}`);
  }
  return run(file.value);
}
