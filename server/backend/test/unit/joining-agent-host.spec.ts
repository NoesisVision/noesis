import { afterEach, describe, expect, it } from 'bun:test';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { AttachedAgentHost } from '#backend/adapters/in/mcp/attached-agent-host';
import { ChannelLink } from '#backend/adapters/in/mcp/channel-link';
import {
  JOIN_COMMAND,
  JoiningAgentHost,
} from '#backend/adapters/in/mcp/joining-agent-host';
import { createMcpServer } from '#backend/adapters/in/mcp/mcp-server';
import { SessionDir } from '#backend/adapters/in/mcp/session-dir';
import {
  LIST_CHANGES,
  REPLY_TO_NOESIS_PAGE,
} from '#backend/adapters/in/mcp/tool-names';
import { AgentTranscript } from '#backend/app/agent/agent-transcript';
import { fakeAgent } from '../support/fake-agent-host';
import { fixedClock } from '../support/fixed-clock';
import { NOW, type TestNoesis, testNoesis } from './test-noesis';

const ChannelNotification = z.object({
  method: z.literal('notifications/claude/channel'),
  params: z.object({
    content: z.string(),
    meta: z.record(z.string(), z.string()),
  }),
});

interface Terminal {
  transcript: AgentTranscript;
  host: JoiningAgentHost;
  own: ReturnType<typeof fakeAgent>;
  heard: z.infer<typeof ChannelNotification>['params'][];
  client: Client | null;
  reply(text: string): Promise<void>;
  call(tool: string, args?: Record<string, unknown>): Promise<void>;
}

let noesis: TestNoesis | null = null;
let terminal: Terminal | null = null;

afterEach(async () => {
  await terminal?.client?.close();
  await terminal?.host.stop();
  await noesis?.cleanup();
  terminal = null;
  noesis = null;
});

async function startedByClaudeCode(
  options: { connected: boolean; waitMs?: number } = { connected: true },
): Promise<Terminal> {
  noesis = await testNoesis();
  const clock = fixedClock(NOW);
  const transcript = new AgentTranscript('joining', 'idle', clock);
  const channel = new ChannelLink();
  const own = fakeAgent(clock);
  const host = new JoiningAgentHost({
    transcript,
    channel,
    attached: new AttachedAgentHost(transcript, channel),
    own: () => ({ ...own.host, transcript }),
    waitMs: options.waitMs ?? 1000,
  });
  const heard: Terminal['heard'] = [];
  let client: Client | null = null;
  if (options.connected) {
    const server = createMcpServer({
      ...noesis,
      version: '0.0.0-test',
      noesis: noesis.noesis,
      sessionFiles: await new SessionDir(noesis.noesis).open(),
      page: { replies: host, transcript },
    });
    channel.attach(server);
    client = new Client({ name: 'claude-code', version: '0' });
    client.fallbackNotificationHandler = (notification) => {
      const parsed = ChannelNotification.safeParse(notification);
      if (parsed.success) heard.push(parsed.data.params);
      return Promise.resolve();
    };
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  }
  const connected = client;
  terminal = {
    transcript,
    host,
    own,
    heard,
    client,
    reply: async (text) => {
      await connected?.callTool({
        name: REPLY_TO_NOESIS_PAGE,
        arguments: { text },
      });
    },
    call: async (tool, args = {}) => {
      await connected?.callTool({ name: tool, arguments: args });
    },
  };
  return terminal;
}

const until = async (done: () => boolean) => {
  for (let tries = 0; tries < 100 && !done(); tries += 1) await Bun.sleep(5);
};

const kindsOf = (transcript: AgentTranscript) =>
  transcript.view().entries.map((entry) => entry.kind);

describe('the page joining the Claude Code session that started Noesis', () => {
  it('offers the reply tool and the channel only to a session the page can join', async () => {
    const { client } = await startedByClaudeCode();
    const { tools } = (await client?.listTools()) ?? { tools: [] };
    expect(tools.map((tool) => tool.name)).toContain(REPLY_TO_NOESIS_PAGE);

    const alone = await testNoesis();
    const server = createMcpServer({
      ...alone,
      version: '0.0.0-test',
      noesis: alone.noesis,
      sessionFiles: await new SessionDir(alone.noesis).open(),
    });
    expect(server.server.getCapabilities()?.experimental).toBeUndefined();
    await alone.cleanup();
  });

  it('joins when the session answers the page’s call, and then speaks through it', async () => {
    const { host, transcript, heard, reply } = await startedByClaudeCode();
    host.join();
    await until(() => heard.length === 1);
    expect(heard[0]?.content).toContain(REPLY_TO_NOESIS_PAGE);
    expect(transcript.view().mode).toBe('joining');

    await reply('ready');
    await until(() => transcript.view().mode === 'joined');
    expect(transcript.view().mode).toBe('joined');
    expect(kindsOf(transcript)).toEqual([]);

    await host.send({ text: 'Design the cancel change', attachments: [] });
    await until(() => heard.length === 2);
    expect(heard[1]?.content).toStartWith('Design the cancel change');
    await reply('It adds CancelWholesaleOrder.');
    expect(kindsOf(transcript)).toEqual(['user', 'assistant']);
  });

  it('works on its own when the session does not answer in time, and joins again when it later does', async () => {
    const { host, transcript, own, reply } = await startedByClaudeCode({
      connected: true,
      waitMs: 20,
    });
    await host.send({ text: 'Scan the code again', attachments: [] });
    expect(transcript.view().mode).toBe('own');
    expect(transcript.view().joinCommand).toBe(JOIN_COMMAND);
    expect(own.sent.map(({ text }) => text)).toEqual(['Scan the code again']);

    transcript.setStatus('working');
    await reply('ready');
    expect(transcript.view().mode).toBe('joined');
    expect(transcript.view().joinCommand).toBeNull();
    expect(own.stopped).toBe(1);
    expect(transcript.view().status).toBe('idle');
    expect(transcript.view().entries.at(-1)).toMatchObject({
      kind: 'note',
      text: expect.stringContaining('Send again what it had not finished'),
    });
  });

  it('works on its own at once when no session is connected', async () => {
    const { host, transcript, own } = await startedByClaudeCode({
      connected: false,
    });
    await host.send({ text: 'Hello', attachments: [] });
    expect(transcript.view().mode).toBe('own');
    expect(own.sent).toHaveLength(1);
  });

  it('shows what the session does through Noesis in the terminal', async () => {
    const { transcript, call } = await startedByClaudeCode();
    await call(LIST_CHANGES);
    const tools = transcript
      .view()
      .entries.filter((entry) => entry.kind === 'tool');
    expect(
      tools.map((entry) =>
        entry.kind === 'tool' ? [entry.tool, entry.where, entry.state] : [],
      ),
    ).toEqual([[LIST_CHANGES, 'terminal', 'done']]);
  });
});
