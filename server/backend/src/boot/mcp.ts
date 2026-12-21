import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { ChannelLink } from '#backend/adapters/in/mcp/channel-link';
import { createMcpServer } from '#backend/adapters/in/mcp/mcp-server';
import { ServingTransport } from '#backend/adapters/in/mcp/serving-transport';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import type { PageReplies } from '#backend/adapters/in/mcp/tools/reply-to-noesis-page.tool';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { serverLogger } from '#backend/platform/logging/logging';
import type { Services } from './services';

const log = serverLogger('mcp');

export interface McpOptions {
  version: string;
  noesis: NoesisDir;
  sessionFiles: SessionFiles;
  services: Services;
  /** The page's way into the session that started this process, when one did. */
  channel: ChannelLink | null;
  replies: PageReplies | null;
  onServing: () => void;
  onStdinEnd: () => void;
}

export interface McpHandle {
  close(): Promise<void>;
}

export function serveMcp(options: McpOptions): McpHandle {
  const { version, noesis, sessionFiles, services, channel, replies } = options;
  const handle = serveStdio(
    () => {
      const server = createMcpServer({
        ...services,
        version,
        noesis,
        sessionFiles,
        replies,
      });
      channel?.attach(server);
      return server;
    },
    {
      transport: new ServingTransport(options.onServing),
      onerror: (error) => {
        log.error('the MCP transport reported {error}', {
          error: String(error),
        });
      },
    },
  );
  process.stdin.once('end', () => {
    log.info('MCP stream closed — shutting down');
    options.onStdinEnd();
  });
  log.info('MCP server serving on stdio');
  return handle;
}
