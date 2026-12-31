import { z } from 'zod';
import {
  type SessionFiles,
  WorkingFileName,
} from '#backend/adapters/in/mcp/session-files';
import {
  FindSystemModel,
  type FindSystemModelHandler,
} from '#backend/app/system-model/find-system-model';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import {
  GET_NEWEST_SYSTEM_MODEL,
  GET_SYSTEM_MODEL,
  SCAN_SYSTEM_MODEL,
} from '../tool-names';
import { writtenSystemModel } from './written-system-model';

const outputSchema = z
  .object({
    scannedAt: z.string().describe('When the model was scanned.'),
    workingFile: z
      .string()
      .describe(
        'The absolute path of the working file the model was written to.',
      ),
  })
  .describe('Where the system model was written.');

export function getSystemModelTool(
  findSystemModel: FindSystemModelHandler,
  files: SessionFiles,
): ToolRegistration {
  return defineTool(
    GET_SYSTEM_MODEL,
    {
      title: 'Get system model',
      description: `Writes the system model of one scan, found by its id, to a working file and answers with its path. Use it to compare the code before and after a change: ${SCAN_SYSTEM_MODEL} answers with the id of the scan it stores, and later scans leave it as it is. ${GET_NEWEST_SYSTEM_MODEL} gives the one scanned last without an id. The model of a real system is large: search the file, never read it whole.`,
      inputSchema: z
        .object({
          id: FindSystemModel.shape.id.describe(
            `The id of the system model, as ${SCAN_SYSTEM_MODEL} answered with it.`,
          ),
          workingFile: WorkingFileName.describe(
            `A file name, e.g. "model-before.json", to write the model to in this session's scratch directory, ${files.dir}, replacing a file of that name.`,
          ),
        })
        .describe('The system model to read, and where to write it.'),
      outputSchema,
      annotations: READ_ONLY,
    },
    async ({ id, workingFile }) =>
      writtenSystemModel(
        files,
        workingFile,
        await findSystemModel.handle({ id }),
      ),
  );
}
