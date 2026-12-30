import { z } from 'zod';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import { DesignBuffer } from '#backend/app/design-buffer/design-buffer';
import type { UpdateDesignBufferHandler } from '#backend/app/design-buffer/update-design-buffer';
import { defineTool, type ToolRegistration, UPDATE } from '../tool';
import { GET_DESIGN_BUFFER, UPDATE_DESIGN_BUFFER } from '../tool-names';
import { success } from '../tool-result';
import { DESIGN_BUFFER_SHAPE } from './design-doc-shape';
import { elementsOf } from './get-design-buffer.tool';
import { fromWorkingFile, workingFilePath } from './working-file';

const SUBJECT = 'design buffer';

const outputSchema = z
  .object({
    elements: z
      .array(z.string())
      .describe(
        'What the design buffer holds now: "added", "modified" or "removed" and the id of each element.',
      ),
  })
  .describe('What the design buffer holds now.');

export function updateDesignBufferTool(
  updateDesignBuffer: UpdateDesignBufferHandler,
  files: SessionFiles,
): ToolRegistration {
  return defineTool(
    UPDATE_DESIGN_BUFFER,
    {
      title: 'Update design buffer',
      description: `Replaces the design buffer whole: what the working file leaves out is gone from the buffer. Start from the one there is, which ${GET_DESIGN_BUFFER} writes to a working file, and pass its path.`,
      inputSchema: z
        .object({ path: workingFilePath(files, SUBJECT, DESIGN_BUFFER_SHAPE) })
        .describe('Where the new design buffer is written.'),
      outputSchema,
      annotations: UPDATE,
    },
    (input) =>
      fromWorkingFile(
        files,
        DesignBuffer,
        SUBJECT,
        input.path,
        async (file) => {
          await updateDesignBuffer.handle({ buffer: file, writer: 'agent' });
          return success('Updated the design buffer.', {
            elements: elementsOf(file),
          });
        },
      ),
  );
}
