import type { McpServer } from '@modelcontextprotocol/server';
import type { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { ToolRegistration } from './tool';

type ToolCall = (...args: never[]) => Promise<{ isError?: boolean }>;

export function watchedBy(
  transcript: AgentTranscript,
  unwatched: ReadonlySet<string>,
): (registration: ToolRegistration) => ToolRegistration {
  return (registration) => (server) => {
    const registerTool = (
      name: string,
      config: never,
      callback: ToolCall,
    ): unknown =>
      (server.registerTool as (...args: unknown[]) => unknown)(
        name,
        config,
        unwatched.has(name) ? callback : watched(transcript, name, callback),
      );
    registration({ registerTool } as unknown as McpServer);
  };
}

function watched(
  transcript: AgentTranscript,
  tool: string,
  callback: ToolCall,
): ToolCall {
  return async (...args) => {
    const entry = transcript.append({
      kind: 'tool',
      toolUseId: crypto.randomUUID(),
      where: 'terminal',
      tool,
      summary: '',
      state: 'running',
    });
    const result = await callback(...args);
    const state = result.isError === true ? 'failed' : 'done';
    transcript.update(entry.id, (was) => ({ ...was, state }));
    return result;
  };
}
