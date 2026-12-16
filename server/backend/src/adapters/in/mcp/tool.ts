import type {
  CallToolResult,
  McpServer,
  ToolAnnotations,
  ToolCallback,
} from '@modelcontextprotocol/server';
import type { z } from 'zod';
import { logged } from './tool-handler';

export type ToolRegistration = (server: McpServer) => void;

interface ToolConfig<Input extends z.ZodObject> {
  title: string;
  description: string;
  inputSchema: Input;
  outputSchema: z.ZodObject;
  annotations: ToolAnnotations;
}

export function defineTool<Input extends z.ZodObject>(
  name: string,
  config: ToolConfig<Input>,
  handler: (input: z.output<Input>) => Promise<CallToolResult>,
): ToolRegistration {
  const callback = logged(name, handler) as ToolCallback<Input>;
  return (server) => {
    server.registerTool(name, config, callback);
  };
}

export const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const CREATE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

export const UPDATE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

export const DELETE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};
