import type { McpServer } from '@modelcontextprotocol/server';

export type ChannelMeta = Record<string, string>;

export class ChannelLink {
  private server: McpServer | null = null;

  attach(server: McpServer): void {
    this.server = server;
  }

  async notify(content: string, meta: ChannelMeta): Promise<boolean> {
    if (this.server === null) return false;
    await this.server.server.notification({
      method: 'notifications/claude/channel',
      params: { content, meta },
    });
    return true;
  }
}
