import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';

const Places = z
  .record(
    z.string(),
    z.strictObject({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }),
  )
  .describe("Where elements stand on the canvas, by the element's id.");

export const VIEW_NAME_LENGTH = 40;

const ViewName = z.string().trim().min(1).max(VIEW_NAME_LENGTH);

export const View = z
  .strictObject({
    id: z.string().startsWith('view|'),
    name: ViewName,
    by: z.enum(['user', 'agent']).describe('Who made the view.'),
    holds: z
      .array(z.string())
      .describe('The ids of the elements the view shows.'),
    places: Places.default({}),
  })
  .describe('A part of the system model someone chose to look at on its own.');
export type View = z.infer<typeof View>;

export const Views = z
  .object({
    views: z.array(View).default([]),
    names: z
      .record(z.string(), ViewName)
      .default({})
      .describe(
        "The names given here to the model's own layers and deployable units, by id.",
      ),
    opened: z
      .strictObject({ view: z.string(), at: z.string() })
      .optional()
      .describe(
        'The view the agent last made, changed or opened, and when: the page opens it.',
      ),
  })
  .describe(
    "One person's views of the system model and the names they gave its layers and units. Kept out of Git.",
  );
export type Views = z.infer<typeof Views>;

export const DesignDocShelf = z.object({
  changeId: ChangeId,
  docId: DesignDocId,
});
export type DesignDocShelf = z.infer<typeof DesignDocShelf>;

export type ViewsShelf = DesignDocShelf | 'system-model';
