import type { DesignDocFieldAuthor } from '#backend/app/design-docs/design-doc-field';
import { assertDesignDocFollowsRules } from '#backend/app/design-docs/invalid-design-doc-error';
import type { Handler } from '#backend/app/handler';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import type { DesignBuffer } from './design-buffer';
import type { DesignBufferRepository } from './design-buffer.repository';

interface UpdateDesignBuffer {
  buffer: DesignBuffer;
  writer: DesignDocFieldAuthor;
}

export type UpdateDesignBufferHandler = Handler<UpdateDesignBuffer, void>;

export function updateDesignBufferHandler(
  designBuffer: DesignBufferRepository,
  systemModels: KnownSystemModels,
): UpdateDesignBufferHandler {
  return {
    async handle({ buffer, writer }) {
      const before = await designBuffer.get();
      assertDesignDocFollowsRules(
        buffer,
        writer,
        await systemModels.findNewestToDesignOn(),
        before,
        'design buffer',
      );
      await designBuffer.save(buffer);
    },
  };
}
