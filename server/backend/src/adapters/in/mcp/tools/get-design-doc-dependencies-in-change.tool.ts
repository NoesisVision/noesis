import type { CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { DesignedDependency } from '#backend/app/design-docs/designed-dependency';
import type { FindDesignDocDependenciesHandler } from '#backend/app/design-docs/find-design-doc-dependencies';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import {
  GET_DESIGN_DOC_DEPENDENCIES_IN_CHANGE,
  GET_NEWEST_DEPENDENCIES,
  LIST_CHANGES,
  LIST_DESIGN_DOCS_IN_CHANGE,
  SCAN_SYSTEM_MODEL,
} from '../tool-names';
import { success } from '../tool-result';
import { DEPENDENCY_RULES, pairOf } from './dependency-words';

const inputSchema = z
  .object({
    change: ChangeId.describe(
      `The id of the change the design document belongs to, as ${LIST_CHANGES} lists it, e.g. "2026-09-24-payment-retry".`,
    ),
    id: DesignDocId.describe(
      `The id of the design document, as ${LIST_DESIGN_DOCS_IN_CHANGE} lists it.`,
    ),
  })
  .describe('The design document whose dependencies to read, and its change.');

const outputSchema = z
  .object({
    dependencies: z
      .array(DesignedDependency)
      .describe(
        "The dependencies the design adds to the newest scan's, marked 'added', then those it takes away, marked 'removed'. One it keeps is not listed.",
      ),
  })
  .describe('What the design does to the dependencies.');

export function getDesignDocDependenciesInChangeTool(
  findDesignDocDependencies: FindDesignDocDependenciesHandler,
): ToolRegistration {
  return defineTool(
    GET_DESIGN_DOC_DEPENDENCIES_IN_CHANGE,
    {
      title: 'Get design document dependencies in change',
      description: `Answers with what one design document does to the dependencies ${GET_NEWEST_DEPENDENCIES} answers with: those only the model with the design done has, marked 'added', and those the design takes away, marked 'removed'. One the design keeps is left out. What the design removes takes its dependencies with it. Before the first scan every dependency the design gives is added. ${DEPENDENCY_RULES} The comparison is only as fresh as the scan: run ${SCAN_SYSTEM_MODEL} first when the code has moved on.`,
      inputSchema,
      outputSchema,
      annotations: READ_ONLY,
    },
    async ({ change, id }) =>
      found(change, id, await findDesignDocDependencies.handle({ change, id })),
  );
}

function found(
  change: ChangeId,
  id: DesignDocId,
  dependencies: DesignedDependency[],
): CallToolResult {
  const between = (status: DesignedDependency['status']) =>
    dependencies
      .filter(
        (dependency) =>
          dependency.kind === 'module_depends_on_module' &&
          dependency.status === status,
      )
      .map(pairOf);
  const added = between('added');
  const removed = between('removed');
  const listed = (verb: string, pairs: string[]) =>
    pairs.length === 0
      ? `${verb} no module dependency`
      : `${verb} ${pairs.length} module ${pairs.length === 1 ? 'dependency' : 'dependencies'}: ${pairs.join(', ')}`;
  return success(
    `Design document ${id} in ${change} ${listed('adds', added)}; it ${listed('removes', removed)}.`,
    { dependencies: dependencies.filter(({ status }) => status !== 'kept') },
  );
}
