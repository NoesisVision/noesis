import type { Handler } from '#backend/app/handler';
import type { DesignBuffer } from './design-buffer';
import type { DesignBufferReader } from './design-buffer.repository';

export type FindDesignBufferHandler = Handler<void, DesignBuffer>;

export function findDesignBufferHandler(
  designBuffer: DesignBufferReader,
): FindDesignBufferHandler {
  return { handle: () => designBuffer.get() };
}
