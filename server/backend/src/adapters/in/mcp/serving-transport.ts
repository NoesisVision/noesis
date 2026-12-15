import {
  isJSONRPCRequest,
  type JSONRPCMessage,
  type Transport,
} from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';

const DISCOVER = 'server/discover';

export class ServingTransport implements Transport {
  private readonly wire: StdioServerTransport;
  private readonly onServing: () => void;
  private serving = false;

  constructor(onServing: () => void, wire = new StdioServerTransport()) {
    this.onServing = onServing;
    this.wire = wire;
  }

  onclose?: Transport['onclose'];
  onerror?: Transport['onerror'];
  onmessage?: Transport['onmessage'];

  async start(): Promise<void> {
    this.wire.onclose = () => this.onclose?.();
    this.wire.onerror = (error) => this.onerror?.(error);
    this.wire.onmessage = (message: JSONRPCMessage) => {
      this.notice(message);
      this.onmessage?.(message);
    };
    await this.wire.start();
  }

  async send(message: JSONRPCMessage): Promise<void> {
    await this.wire.send(message);
  }

  async close(): Promise<void> {
    await this.wire.close();
  }

  private notice(message: JSONRPCMessage): void {
    if (this.serving) return;
    if (isJSONRPCRequest(message) && message.method === DISCOVER) return;
    this.serving = true;
    this.onServing();
  }
}
