import type { CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { Dependency } from '#backend/app/system-model/dependencies';
import type { FindNewestDependenciesHandler } from '#backend/app/system-model/find-newest-dependencies';
import { defineTool, READ_ONLY, type ToolRegistration } from '../tool';
import {
  GET_NEWEST_DEPENDENCIES,
  GET_NEWEST_SYSTEM_MODEL,
  SCAN_SYSTEM_MODEL,
} from '../tool-names';
import { success } from '../tool-result';
import { countsOf, DEPENDENCY_RULES } from './dependency-words';

const inputSchema = z
  .object({})
  .describe('Nothing to pass: the answer is read off the model scanned last.');

const outputSchema = z
  .object({
    dependencies: z
      .array(Dependency)
      .nullable()
      .describe(
        'Every dependency of the model scanned last: between building blocks first, then between modules. Null when nothing is scanned yet.',
      ),
  })
  .describe('What depends on what in the newest system model.');

export function getNewestDependenciesTool(
  findNewestDependencies: FindNewestDependenciesHandler,
): ToolRegistration {
  return defineTool(
    GET_NEWEST_DEPENDENCIES,
    {
      title: 'Get newest dependencies',
      description: `Answers with what depends on what in the system model scanned last — the model ${GET_NEWEST_SYSTEM_MODEL} answers with — or null when nothing is scanned yet. ${DEPENDENCY_RULES} Refresh the model first with ${SCAN_SYSTEM_MODEL} when the code has moved on.`,
      inputSchema,
      outputSchema,
      annotations: READ_ONLY,
    },
    async () => found(await findNewestDependencies.handle()),
  );
}

function found(dependencies: Dependency[] | null): CallToolResult {
  const summary =
    dependencies === null
      ? `No system model is scanned yet. Scan one with ${SCAN_SYSTEM_MODEL}.`
      : `Dependencies of the newest system model: ${countsOf(dependencies)}.`;
  return success(summary, { dependencies });
}
