import type { ToolAnnotations } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import type { UseViewToolHandler } from '#backend/app/views/use-view-tool';
import { VIEW_TOOLS, type ViewToolName } from '#backend/app/views/view-desk';
import type { ViewsShelf } from '#backend/app/views/views';
import { serverLogger } from '#backend/platform/logging/logging';
import {
  CREATE,
  DELETE,
  defineTool,
  READ_ONLY,
  type ToolRegistration,
  UPDATE,
} from '../tool';
import { failure, success } from '../tool-result';

const log = serverLogger('mcp', 'views');

const PLACE = {
  change: ChangeId.optional().describe(
    "The change of the design document whose views these are. Leave it and designDoc out for the system model's own views.",
  ),
  designDoc: DesignDocId.optional().describe(
    'The design document whose views these are, with its change.',
  ),
};

const ANNOTATIONS: Record<ViewToolName, ToolAnnotations> = {
  search_elements: READ_ONLY,
  most_connected: READ_ONLY,
  get_relations: READ_ONLY,
  list_views: READ_ONLY,
  get_view: READ_ONLY,
  create_view: CREATE,
  add_to_view: UPDATE,
  remove_from_view: UPDATE,
  rename_view: UPDATE,
  delete_view: DELETE,
  open_view: UPDATE,
};

const TITLES: Record<ViewToolName, string> = {
  search_elements: 'Search the system model',
  most_connected: 'List the most connected elements',
  get_relations: 'Get relations of an element',
  list_views: 'List views',
  get_view: 'Get view',
  create_view: 'Create view',
  add_to_view: 'Add to view',
  remove_from_view: 'Remove from view',
  rename_view: 'Rename view',
  delete_view: 'Delete view',
  open_view: 'Open view',
};

const outputSchema = z
  .object({
    answer: z
      .string()
      .describe(
        'What was found or done, one element, view or relation to a line.',
      ),
  })
  .describe('The answer of the view tool.');

const PAGE_SEES =
  "Views are diagrams of parts of the system model, kept for this repository; a design document's views are of the newest scan with that design applied. An open Noesis page shows a change at once.";

export function viewTools(useViewTool: UseViewToolHandler): ToolRegistration[] {
  return (Object.keys(VIEW_TOOLS) as ViewToolName[]).map((name) => {
    const { description, input } = VIEW_TOOLS[name];
    return defineTool(
      name,
      {
        title: TITLES[name],
        description: `${description} ${PAGE_SEES}`,
        inputSchema: input.extend(PLACE),
        outputSchema,
        annotations: ANNOTATIONS[name],
      },
      async ({ change, designDoc, ...given }) => {
        const shelf = shelfOf(change, designDoc);
        if (shelf === null)
          return failure(
            'Name both change and designDoc for a design document’s views, or neither for the system model’s.',
          );
        const { text, refused } = await useViewTool.handle({
          shelf,
          tool: name,
          input: given,
        });
        log.info('{tool} on {place} with {input}: {outcome}', {
          tool: name,
          place:
            shelf === 'system-model'
              ? shelf
              : `${shelf.changeId}/${shelf.docId}`,
          input: JSON.stringify(given),
          outcome: `${refused ? 'refused: ' : ''}${text.split('\n')[0] ?? ''}`,
        });
        return refused ? failure(text) : success(text, { answer: text });
      },
    );
  });
}

function shelfOf(
  change: string | undefined,
  designDoc: string | undefined,
): ViewsShelf | null {
  if (change === undefined && designDoc === undefined) return 'system-model';
  if (change === undefined || designDoc === undefined) return null;
  return {
    changeId: ChangeId.parse(change),
    docId: DesignDocId.parse(designDoc),
  };
}
