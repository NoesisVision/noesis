import { z } from 'zod';
import {
  type SessionFiles,
  WorkingFileName,
} from '#backend/adapters/in/mcp/session-files';
import { DesignBuffer } from '#backend/app/design-buffer/design-buffer';
import type { FindDesignBufferHandler } from '#backend/app/design-buffer/find-design-buffer';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import { GET_DESIGN_BUFFER, UPDATE_DESIGN_BUFFER } from '../tool-names';
import { success } from '../tool-result';

const outputSchema = z
  .object({
    elements: z
      .array(z.string())
      .describe(
        'What the design buffer holds: "added", "modified" or "removed" and the id of each element. Relations are not listed.',
      ),
    designBuffer: DesignBuffer.optional().describe(
      'The design buffer as stored now, whole. Absent when it was written to a working file.',
    ),
    workingFile: z
      .string()
      .optional()
      .describe(
        'The absolute path of the working file the design buffer was written to, when one was asked for.',
      ),
  })
  .describe('The design buffer, inline or as a working file.');

export function getDesignBufferTool(
  findDesignBuffer: FindDesignBufferHandler,
  files: SessionFiles,
): ToolRegistration {
  return defineTool(
    GET_DESIGN_BUFFER,
    {
      title: 'Get design buffer',
      description: `Answers with the design buffer, one for the repository: changes to the newest system model that no design document holds yet, in the parts of a design document. Empty when nothing waits. To revise it, name a "workingFile": the buffer is written there as the working file ${UPDATE_DESIGN_BUFFER} reads, and its path comes back instead of the buffer.`,
      inputSchema: z
        .object({
          workingFile: WorkingFileName.optional().describe(
            `A file name, e.g. "design-buffer.json", to write the design buffer to as a working file in this session's scratch directory, ${files.dir}, replacing a file of that name. Left out, the buffer comes back inline.`,
          ),
        })
        .describe('Where to write the design buffer.'),
      outputSchema,
      annotations: READ_ONLY,
    },
    async ({ workingFile }) => {
      const designBuffer = await findDesignBuffer.handle();
      const elements = elementsOf(designBuffer);
      const found = `The design buffer holds ${elements.length} elements.`;
      if (workingFile === undefined)
        return success(found, { elements, designBuffer });
      const path = files.write(workingFile, DesignBuffer, designBuffer);
      return success(
        `${found} Written to ${path}. Edit it there and pass its path to ${UPDATE_DESIGN_BUFFER}.`,
        { elements, workingFile: path },
      );
    },
  );
}

export function elementsOf({
  relations: _relations,
  ...lists
}: DesignBuffer): string[] {
  return Object.values(lists).flatMap(({ added, modified, removed }) => [
    ...added.map(({ id }) => `added ${id}`),
    ...modified.map(({ id }) => `modified ${id}`),
    ...removed.map((id) => `removed ${id}`),
  ]);
}
