import type { CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  type SessionFiles,
  WorkingFileName,
} from '#backend/adapters/in/mcp/session-files';
import type { FindNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import { GET_NEWEST_SYSTEM_MODEL, SCAN_SYSTEM_MODEL } from '../tool-names';
import { success } from '../tool-result';
import { writtenSystemModel } from './written-system-model';

const outputSchema = z
  .object({
    scannedAt: z
      .string()
      .nullable()
      .describe(
        'When the model was scanned. Null when nothing is scanned yet.',
      ),
    workingFile: z
      .string()
      .nullable()
      .describe(
        'The absolute path of the working file the model was written to. Null when nothing is scanned yet: no file is written then.',
      ),
  })
  .describe('Where the newest system model of this repository was written.');

export function getNewestSystemModelTool(
  findNewestSystemModel: FindNewestSystemModelHandler,
  files: SessionFiles,
): ToolRegistration {
  return defineTool(
    GET_NEWEST_SYSTEM_MODEL,
    {
      title: 'Get newest system model',
      description: `Writes the system model scanned last — its modules, building blocks and behaviors, each with the id a design document names it by — to a working file and answers with its path, or with null when nothing is scanned yet. Design documents are diffs against this model, so read it before designing a change; refresh it first with ${SCAN_SYSTEM_MODEL} when the code has moved on. The model of a real system is large: search the file, never read it whole.`,
      inputSchema: z
        .object({
          workingFile: WorkingFileName.describe(
            `A file name, e.g. "system-model.json", to write the model to in this session's scratch directory, ${files.dir}, replacing a file of that name.`,
          ),
        })
        .describe('Where to write the model scanned last.'),
      outputSchema,
      annotations: READ_ONLY,
    },
    async ({ workingFile }) => {
      const systemModel = await findNewestSystemModel.handle();
      if (systemModel === null) return nothingScanned();
      return writtenSystemModel(files, workingFile, systemModel);
    },
  );
}

function nothingScanned(): CallToolResult {
  return success(
    `No system model is scanned yet. Scan one with ${SCAN_SYSTEM_MODEL}.`,
    { scannedAt: null, workingFile: null },
  );
}
