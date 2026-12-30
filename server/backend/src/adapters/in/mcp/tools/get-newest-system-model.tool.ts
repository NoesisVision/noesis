import type { CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  type SessionFiles,
  WorkingFileName,
} from '#backend/adapters/in/mcp/session-files';
import type { FindNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';
import { SystemModel } from '#backend/app/system-model/system-model';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import { GET_NEWEST_SYSTEM_MODEL, SCAN_SYSTEM_MODEL } from '../tool-names';
import { success } from '../tool-result';

const outputSchema = z
  .object({
    systemModel: SystemModel.nullish().describe(
      'The model scanned last, whole. Null when nothing is scanned yet. Absent when it was written to a working file.',
    ),
    scannedAt: z
      .string()
      .optional()
      .describe('When the model in the working file was scanned.'),
    workingFile: z
      .string()
      .optional()
      .describe(
        'The absolute path of the working file the model was written to, when one was asked for.',
      ),
  })
  .describe('The newest system model of this repository.');

export function getNewestSystemModelTool(
  findNewestSystemModel: FindNewestSystemModelHandler,
  files: SessionFiles,
): ToolRegistration {
  return defineTool(
    GET_NEWEST_SYSTEM_MODEL,
    {
      title: 'Get newest system model',
      description: `Answers with the system model scanned last — its modules, building blocks and behaviors, each with the id a design document names it by — or null when nothing is scanned yet. Design documents are diffs against this model, so read it before designing a change; refresh it first with ${SCAN_SYSTEM_MODEL} when the code has moved on. The model of a real system is large: name a "workingFile" to have it written there instead, and search that file.`,
      inputSchema: z
        .object({
          workingFile: WorkingFileName.optional().describe(
            `A file name, e.g. "system-model.json", to write the model to in this session's scratch directory, ${files.dir}, replacing a file of that name. Left out, the model comes back inline.`,
          ),
        })
        .describe('Where to write the model scanned last.'),
      outputSchema,
      annotations: READ_ONLY,
    },
    async ({ workingFile }) => {
      const systemModel = await findNewestSystemModel.handle();
      if (systemModel === null || workingFile === undefined)
        return found(systemModel);
      const path = files.write(workingFile, SystemModel, systemModel);
      return success(`${summary(systemModel)} Written to ${path}.`, {
        scannedAt: systemModel.scanned_at,
        workingFile: path,
      });
    },
  );
}

function found(systemModel: SystemModel | null): CallToolResult {
  return success(summary(systemModel), { systemModel });
}

function summary(model: SystemModel | null): string {
  if (model === null) {
    return `No system model is scanned yet. Scan one with ${SCAN_SYSTEM_MODEL}.`;
  }
  return `System model ${model.name} (${model.id}), scanned at ${model.scanned_at}: ${model.modules.length} modules, ${model.buildingBlocks.length} building blocks, ${model.behaviors.length} behaviors.`;
}
