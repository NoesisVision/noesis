import type { z } from 'zod';
import { DesignChanges } from '#backend/app/design-docs/design-doc';

const designBufferSchema = DesignChanges.describe(
  'The design buffer: graph/design-buffer.json, one for the repository. Changes to the newest system model that no design document holds yet, kept until one takes them up. It has the parts of a design document and follows the same rules, and is never implemented itself.',
);

export const DesignBuffer = Object.assign(designBufferSchema, {
  empty: (): DesignBuffer => designBufferSchema.parse({}),
});
export type DesignBuffer = z.infer<typeof designBufferSchema>;
