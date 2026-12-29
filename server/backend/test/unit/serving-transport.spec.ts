import { describe, expect, it } from 'bun:test';
import { PassThrough } from 'node:stream';
import {
  CLIENT_INFO_META_KEY,
  type JSONRPCMessage,
  METHOD_NOT_FOUND,
} from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { ServingTransport } from '#backend/adapters/in/mcp/serving-transport';

const discover = (client: string) => ({
  jsonrpc: '2.0',
  id: 1,
  method: 'server/discover',
  params: { _meta: { [CLIENT_INFO_META_KEY]: { name: client, version: '1' } } },
});

async function opened(oldRevisionFor: RegExp | null, client: string) {
  const input = new PassThrough();
  const output = new PassThrough();
  const written: string[] = [];
  output.on('data', (chunk: Buffer) => written.push(chunk.toString()));
  const passed: JSONRPCMessage[] = [];
  const discovered: string[] = [];
  let serving = 0;
  const transport = new ServingTransport(
    {
      onServing: () => {
        serving += 1;
      },
      onDiscover: (name) => discovered.push(name),
      oldRevisionFor,
    },
    new StdioServerTransport(input, output),
  );
  transport.onmessage = (message) => passed.push(message);
  await transport.start();
  input.write(`${JSON.stringify(discover(client))}\n`);
  await Bun.sleep(10);
  await transport.close();
  return { written: written.join(''), passed, discovered, serving };
}

describe('ServingTransport', () => {
  it('answers Claude Code’s newest-revision opening as an older server would, so the channel can push', async () => {
    const { written, passed, discovered, serving } = await opened(
      /^claude-code$/,
      'claude-code',
    );
    expect(passed).toEqual([]);
    expect(JSON.parse(written)).toEqual({
      jsonrpc: '2.0',
      id: 1,
      error: { code: METHOD_NOT_FOUND, message: 'Method not found' },
    });
    expect(discovered).toEqual(['claude-code']);
    expect(serving).toBe(0);
  });

  it('lets every other client open on the newest revision', async () => {
    const other = await opened(/^claude-code$/, 'another-host');
    expect(other.passed).toHaveLength(1);
    expect(other.written).toBe('');
    const unjoinable = await opened(null, 'claude-code');
    expect(unjoinable.passed).toHaveLength(1);
  });
});
