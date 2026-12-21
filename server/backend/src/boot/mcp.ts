import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { ChannelLink } from '#backend/adapters/in/mcp/channel-link';
import {
  type AttachedPage,
  createMcpServer,
} from '#backend/adapters/in/mcp/mcp-server';
import { ServingTransport } from '#backend/adapters/in/mcp/serving-transport';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { serverLogger } from '#backend/platform/logging/logging';
import type { Services } from './services';

const log = serverLogger('mcp');

const CHANNEL_HOSTS = /^claude[-_ ]?code$/i;

export interface McpOptions {
  version: string;
  noesis: NoesisDir;
  sessionFiles: SessionFiles;
  services: Services;
  channel: ChannelLink | null;
  page: AttachedPage | null;
  onServing: () => void;
  onStdinEnd: () => void;
}

export interface McpHandle {
  close(): Promise<void>;
}

export function serveMcp(options: McpOptions): McpHandle {
  const { version, noesis, sessionFiles, services, channel, page } = options;
  const handle = serveStdio(
    () => {
      const server = createMcpServer({
        ...services,
        version,
        noesis,
        sessionFiles,
        page,
      });
      channel?.attach(server);
      return server;
    },
    {
      transport: new ServingTransport({
        onServing: options.onServing,
        onDiscover: (client) =>
          log.info('{client} opened on the newest MCP revision', { client }),
        oldRevisionFor: channel === null ? null : CHANNEL_HOSTS,
      }),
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
