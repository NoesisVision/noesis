import { afterEach, describe, expect, it, mock } from 'bun:test';
import type {
  CanUseTool,
  HookCallback,
  Options,
  PermissionResult,
} from '@anthropic-ai/claude-agent-sdk';
import { AgentTranscript } from '#backend/app/agent/agent-transcript';
import { fixedClock } from '../support/fixed-clock';

let opened: Options | null = null;
let streamed: unknown[] = [];
let throwsWhenClosed = false;

const real = await import('@anthropic-ai/claude-agent-sdk');

void mock.module('@anthropic-ai/claude-agent-sdk', () => ({
  ...real,
  query: ({ options }: { options: Options }) => {
    opened = options;
    const waiting = [...streamed];
    let end = (): void => undefined;
    const ended = new Promise<void>((resolve) => {
      end = resolve;
    });
    return {
      [Symbol.asyncIterator]: () => ({
        next: async () => {
          const value = waiting.shift();
          if (value !== undefined) return { done: false, value };
          await ended;
          if (throwsWhenClosed) throw new Error('aborted');
          return { done: true, value: undefined };
        },
      }),
      interrupt: () => Promise.resolve(),
      close: () => end(),
    };
  },
}));

const { ClaudeCodeAgentHost } =
  await import('#backend/adapters/out/agent/claude-code-agent-host');

async function started() {
  const transcript = new AgentTranscript(
    'own',
    'idle',
    fixedClock('2026-12-21T10:00:00.000Z'),
  );
  const host = new ClaudeCodeAgentHost({
    transcript,
    cwd: '/repo',
    claudeExecutable: 'claude',
    pluginRoot: '/plugins/claude-code',
    asksFirst: ['delete_change'],
    env: {},
    allowedTools: [],
  });
  await host.send({ text: 'Hello', attachments: [] });
  const options = opened;
  if (options === null) throw new Error('no session was opened');
  const judge = options.hooks?.PreToolUse?.[0]?.hooks[0] as HookCallback;
  const canUseTool = options.canUseTool as CanUseTool;
  const hook = (tool: string, input: Record<string, unknown>) =>
    judge(
      {
        hook_event_name: 'PreToolUse',
        tool_name: tool,
        tool_input: input,
        tool_use_id: `toolu_${tool}`,
        session_id: 's',
        transcript_path: '/t',
        cwd: '/repo',
      } as never,
      `toolu_${tool}`,
      { signal: new AbortController().signal },
    );
  const ask = (tool: string, input: Record<string, unknown>, id: string) => {
    let settled: PermissionResult | null = null;
    let times = 0;
    void canUseTool(tool, input, {
      signal: new AbortController().signal,
      toolUseID: id,
      suggestions: [
        {
          type: 'addRules',
          rules: [{ toolName: tool }],
          behavior: 'allow',
          destination: 'localSettings',
        },
      ],
    } as never).then((result) => {
      settled = result;
      times += 1;
    });
    return {
      result: () => settled as PermissionResult | null,
      times: () => times,
    };
  };
  return { host, transcript, hook, ask };
}

const entry = (transcript: AgentTranscript, id: string) =>
  transcript.view().entries.find((e) => 'toolUseId' in e && e.toolUseId === id);

afterEach(() => {
  streamed = [];
  throwsWhenClosed = false;
});

const replying = (text: string) => ({
  type: 'stream_event',
  event: {
    type: 'content_block_delta',
    index: 0,
    delta: { type: 'text_delta', text },
  },
  parent_tool_use_id: null,
});

describe('the page’s own Claude Code session', () => {
  it('finishes a reply that was arriving when it is stopped, and does not say it ended', async () => {
    for (const throws of [false, true]) {
      streamed = [replying('Reading the build')];
      throwsWhenClosed = throws;
      const { host, transcript } = await started();
      await Bun.sleep(5);
      await host.stop();
      await Bun.sleep(5);
      const reply = transcript
        .view()
        .entries.find((e) => e.kind === 'assistant');
      expect(reply).toMatchObject({
        text: 'Reading the build',
        streaming: false,
      });
      expect(transcript.view().status).toBe('working');
    }
  });

  it('lets the policy allow, ask about or refuse each tool call, and shows a refusal', async () => {
    const { host, transcript, hook } = await started();
    expect(await hook('mcp__plugin_noesis_noesis__list_changes', {})).toEqual(
      {},
    );
    expect(
      await hook('mcp__plugin_noesis_noesis__delete_change', {}),
    ).toMatchObject({ hookSpecificOutput: { permissionDecision: 'ask' } });
    expect(await hook('Read', { file_path: '/etc/passwd' })).toMatchObject({
      hookSpecificOutput: { permissionDecision: 'deny' },
    });
    expect(entry(transcript, 'toolu_Read')).toMatchObject({
      kind: 'tool',
      state: 'failed',
    });
    await host.stop();
  });

  it('holds a permission until the person decides, once, and keeps "allow always" to this session', async () => {
    const { host, transcript, ask } = await started();
    const asked = ask('Bash', { command: 'mvn -q verify' }, 'toolu_1');
    await Bun.sleep(0);
    expect(transcript.view().status).toBe('waiting');
    expect(entry(transcript, 'toolu_1')).toMatchObject({ decision: null });
    await host.decide('toolu_1', 'allowAlways');
    await host.decide('toolu_1', 'deny');
    await Bun.sleep(0);
    expect(asked.times()).toBe(1);
    expect(asked.result()).toMatchObject({
      behavior: 'allow',
      updatedPermissions: [{ destination: 'session' }],
    });
    expect(entry(transcript, 'toolu_1')).toMatchObject({
      decision: 'allowAlways',
    });
    await host.stop();
  });

  it('refuses what is still held when the person stops or interrupts it', async () => {
    const { host, transcript, ask } = await started();
    const question = ask('AskUserQuestion', { questions: [] }, 'toolu_q');
    const permission = ask('Bash', { command: 'ls' }, 'toolu_p');
    await Bun.sleep(0);
    await host.interrupt();
    await Bun.sleep(0);
    expect(permission.result()).toMatchObject({ behavior: 'deny' });
    expect(entry(transcript, 'toolu_p')).toMatchObject({ decision: 'deny' });
    const later = ask('Bash', { command: 'ls' }, 'toolu_later');
    await Bun.sleep(0);
    await host.stop();
    await Bun.sleep(0);
    expect(question.result()).toMatchObject({ behavior: 'deny' });
    expect(later.result()).toMatchObject({ behavior: 'deny' });
  });
});
