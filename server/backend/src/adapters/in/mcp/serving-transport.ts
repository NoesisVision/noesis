import {
  CLIENT_INFO_META_KEY,
  isJSONRPCRequest,
  type JSONRPCMessage,
  type JSONRPCRequest,
  METHOD_NOT_FOUND,
  type Transport,
} from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';

const DISCOVER = 'server/discover';

export interface ServingOptions {
  onServing: () => void;
  onDiscover?: (client: string) => void;
  oldRevisionFor?: RegExp | null;
}

export class ServingTransport implements Transport {
  private readonly wire: StdioServerTransport;
  private readonly onServing: () => void;
  private readonly onDiscover: (client: string) => void;
  private readonly oldRevisionFor: RegExp | null;
  private serving = false;

  constructor(options: ServingOptions, wire = new StdioServerTransport()) {
    this.onServing = options.onServing;
    this.onDiscover = options.onDiscover ?? (() => undefined);
    this.oldRevisionFor = options.oldRevisionFor ?? null;
    this.wire = wire;
  }

  onclose?: Transport['onclose'];
  onerror?: Transport['onerror'];
  onmessage?: Transport['onmessage'];

  async start(): Promise<void> {
    this.wire.onclose = () => this.onclose?.();
    this.wire.onerror = (error) => this.onerror?.(error);
    this.wire.onmessage = (message: JSONRPCMessage) => {
      if (this.declines(message)) {
        void this.wire.send({
          jsonrpc: '2.0',
          id: message.id,
          error: { code: METHOD_NOT_FOUND, message: 'Method not found' },
        });
        return;
      }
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

  private declines(message: JSONRPCMessage): message is JSONRPCRequest {
    if (!isJSONRPCRequest(message) || message.method !== DISCOVER) return false;
    const client = clientNameOf(message);
    this.onDiscover(client);
    return this.oldRevisionFor?.test(client) === true;
  }

  private notice(message: JSONRPCMessage): void {
    if (this.serving) return;
    if (isJSONRPCRequest(message) && message.method === DISCOVER) return;
    this.serving = true;
    this.onServing();
  }
}

function clientNameOf(request: JSONRPCRequest): string {
  const meta = request.params?._meta;
  const info =
    typeof meta === 'object' && meta !== null
      ? (meta as Record<string, unknown>)[CLIENT_INFO_META_KEY]
      : undefined;
  const name =
    typeof info === 'object' && info !== null
      ? (info as Record<string, unknown>).name
      : undefined;
  return typeof name === 'string' ? name : '';
}
