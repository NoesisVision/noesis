import {
  type CanUseTool,
  type HookCallback,
  type PermissionResult,
  type PermissionUpdate,
  type Query,
  query,
  type SDKAssistantMessage,
  type SDKMessage,
  type SDKPartialAssistantMessage,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import type { AgentHost } from '#backend/app/agent/agent-host';
import {
  AgentQuestion,
  type PermissionDecision,
} from '#backend/app/agent/agent-session';
import { isCommand, promptOf, startsTask } from '#backend/app/agent/agent-task';
import type { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { SendAgentMessage } from '#backend/app/agent/send-agent-message';
import { serverLogger } from '#backend/platform/logging/logging';
import { AsyncQueue } from './async-queue';
import { judgeToolUse, type ToolPolicyScope } from './tool-policy';
import { describeToolInput, summarizeToolInput } from './tool-summary';

const log = serverLogger('agent');

const ASK_USER_QUESTION = 'AskUserQuestion';

export interface ClaudeCodeAgentHostOptions {
  transcript: AgentTranscript;
  cwd: string;
  claudeExecutable: string;
  pluginRoot: string;
  asksFirst: readonly string[];
  env: Record<string, string>;
  allowedTools: string[];
}

interface Held {
  kind: 'question' | 'permission';
  input: Record<string, unknown>;
  suggestions: PermissionUpdate[];
  resolve: (result: PermissionResult) => void;
}

export class ClaudeCodeAgentHost implements AgentHost {
  readonly transcript: AgentTranscript;
  private readonly options: ClaudeCodeAgentHostOptions;
  private readonly inbox = new AsyncQueue<SDKUserMessage>();
  private readonly held = new Map<string, Held>();
  private readonly abort = new AbortController();
  private session: Query | undefined;
  private streaming: { id: string; text: string } | null = null;

  constructor(options: ClaudeCodeAgentHostOptions) {
    this.options = options;
    this.transcript = options.transcript;
  }

  join(): void {}

  async send(given: SendAgentMessage): Promise<void> {
    const message = isCommand(given.text)
      ? { ...given, task: undefined }
      : given;
    const starts = startsTask(message.task, this.transcript.lastTask());
    log.info('the page asked {text} on {task}', {
      text: message.text,
      task:
        message.task === undefined ? 'no task' : JSON.stringify(message.task),
    });
    this.transcript.append({
      kind: 'user',
      text: message.text,
      attachments: message.attachments,
      task: message.task ?? null,
      starts,
    });
    if (!this.alive()) {
      this.transcript.note(
        'The session has ended; start Noesis again to open a new one.',
        'error',
      );
      return;
    }
    this.ensureStarted();
    this.transcript.setStatus('working');
    this.inbox.push(userMessage(message, starts));
    await Promise.resolve();
  }

  async answer(
    toolUseId: string,
    answers: Record<string, string>,
  ): Promise<void> {
    const held = this.take(toolUseId, 'question');
    if (held === undefined) return;
    this.recordAnswers(toolUseId, answers);
    this.transcript.setStatus('working');
    held.resolve({
      behavior: 'allow',
      updatedInput: { ...held.input, answers },
    });
    await Promise.resolve();
  }

  async decide(toolUseId: string, decision: PermissionDecision): Promise<void> {
    const held = this.take(toolUseId, 'permission');
    if (held === undefined) return;
    this.recordDecision(toolUseId, decision);
    this.transcript.setStatus('working');
    held.resolve(decided(held, decision));
    await Promise.resolve();
  }

  async interrupt(): Promise<void> {
    this.refuseAll();
    await this.session?.interrupt();
  }

  async stop(): Promise<void> {
    this.refuseAll();
    this.abort.abort();
    this.inbox.end();
    this.session?.close();
    await Promise.resolve();
  }

  private ensureStarted(): void {
    if (this.session !== undefined) return;
    this.session = this.open();
    void this.follow(this.session);
  }

  private alive(): boolean {
    const { status } = this.transcript.view();
    return status !== 'stopped' && status !== 'failed';
  }

  private open(): Query {
    const { cwd, claudeExecutable, pluginRoot, env, allowedTools } =
      this.options;
    return query({
      prompt: this.inbox,
      options: {
        cwd,
        pathToClaudeCodeExecutable: claudeExecutable,
        plugins: [{ type: 'local', path: pluginRoot }],
        env,
        permissionMode: 'default',
        allowedTools,
        hooks: { PreToolUse: [{ hooks: [this.judge] }] },
        includePartialMessages: true,
        abortController: this.abort,
        canUseTool: this.canUseTool,
        stderr: (line) => log.debug('claude: {line}', { line }),
      },
    });
  }

  private async follow(session: Query): Promise<void> {
    try {
      for await (const message of session) this.receive(message);
      this.closeReply();
      if (this.abort.signal.aborted) return;
      this.transcript.setStatus('stopped', 'The session ended.');
    } catch (error) {
      this.closeReply();
      if (this.abort.signal.aborted) return;
      log.error('the agent session failed: {error}', { error: String(error) });
      this.transcript.setStatus('failed', String(error));
    }
  }

  private receive(message: SDKMessage): void {
    if ('parent_tool_use_id' in message && message.parent_tool_use_id !== null)
      return;
    switch (message.type) {
      case 'system':
        if (
          message.subtype === 'init' &&
          this.transcript.view().sessionId === null
        ) {
          this.transcript.setSessionId(message.session_id);
          this.transcript.note(
            `Claude Code ${message.claude_code_version}, ${message.model}.`,
          );
        }
        return;
      case 'stream_event':
        this.stream(message);
        return;
      case 'assistant':
        this.spoken(message);
        return;
      case 'user':
        this.toolResults(message);
        return;
      case 'result':
        this.closeReply();
        if (message.is_error && message.subtype !== 'success') {
          this.transcript.note(message.errors.join('\n'), 'error');
        }
        this.transcript.setStatus('idle');
        return;
      default:
        return;
    }
  }

  private stream(message: SDKPartialAssistantMessage): void {
    const { event } = message;
    if (
      event.type === 'content_block_delta' &&
      event.delta.type === 'text_delta'
    ) {
      const current = this.streaming ?? this.openReply();
      current.text += event.delta.text;
      const { id, text } = current;
      this.transcript.update(id, (entry) => ({ ...entry, text }));
    }
  }

  private openReply(): { id: string; text: string } {
    const entry = this.transcript.append({
      kind: 'assistant',
      text: '',
      streaming: true,
    });
    this.streaming = { id: entry.id, text: '' };
    return this.streaming;
  }

  private closeReply(text?: string): void {
    if (this.streaming === null) return;
    const { id } = this.streaming;
    this.streaming = null;
    const whole =
      text ?? this.transcript.find('assistant', (e) => e.id === id)?.text ?? '';
    this.replied(id, whole);
  }

  private replied(id: string, text: string): void {
    this.transcript.update(id, (entry) => ({
      ...entry,
      text,
      streaming: false,
    }));
  }

  private spoken(message: SDKAssistantMessage): void {
    for (const block of message.message.content) {
      if (block.type === 'text') {
        if (this.streaming === null) {
          const entry = this.transcript.append({
            kind: 'assistant',
            text: block.text,
            streaming: false,
          });
          this.replied(entry.id, block.text);
        } else {
          this.closeReply(block.text);
        }
      } else if (
        block.type === 'tool_use' &&
        block.name !== ASK_USER_QUESTION
      ) {
        this.transcript.append({
          kind: 'tool',
          toolUseId: block.id,
          where: 'here',
          tool: block.name,
          summary: summarizeToolInput(block.input as Record<string, unknown>),
          state: 'running',
        });
      }
    }
  }

  private toolResults(message: SDKUserMessage): void {
    const { content } = message.message;
    if (typeof content === 'string') return;
    for (const block of content) {
      if (block.type !== 'tool_result') continue;
      const tool = this.transcript.find(
        'tool',
        (entry) => entry.toolUseId === block.tool_use_id,
      );
      if (tool === undefined) continue;
      const state = block.is_error ? 'failed' : 'done';
      this.transcript.update(tool.id, (entry) => ({ ...entry, state }));
    }
  }

  private readonly judge: HookCallback = (input) => {
    if (input.hook_event_name !== 'PreToolUse') return Promise.resolve({});
    const verdict = judgeToolUse(
      this.transcript.lastTask(),
      {
        tool: input.tool_name,
        input: (input.tool_input ?? {}) as Record<string, unknown>,
      },
      this.policyScope(),
    );
    if (verdict.verdict === 'allow') return Promise.resolve({});
    log.info('{verdict} {tool} with {input}: {reason}', {
      verdict: verdict.verdict === 'ask' ? 'asked about' : 'refused',
      tool: input.tool_name,
      input: JSON.stringify(input.tool_input ?? {}),
      reason: verdict.reason,
    });
    if (verdict.verdict === 'refuse') {
      this.transcript.append({
        kind: 'tool',
        toolUseId: input.tool_use_id,
        where: 'here',
        tool: input.tool_name,
        summary: `refused: ${verdict.reason}`,
        state: 'failed',
      });
    }
    return Promise.resolve({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: verdict.verdict === 'ask' ? 'ask' : 'deny',
        permissionDecisionReason: verdict.reason,
      },
    });
  };

  private policyScope(): ToolPolicyScope {
    return {
      pluginRoot: this.options.pluginRoot,
      repositoryRoot: this.options.cwd,
      asksFirst: this.options.asksFirst,
    };
  }

  private readonly canUseTool: CanUseTool = (toolName, input, options) => {
    const { toolUseID, signal, suggestions = [] } = options;
    if (signal.aborted) return Promise.resolve(DENIED);
    return new Promise<PermissionResult>((resolve) => {
      const kind = toolName === ASK_USER_QUESTION ? 'question' : 'permission';
      this.held.set(toolUseID, { kind, input, suggestions, resolve });
      signal.addEventListener('abort', () => this.refuse(toolUseID), {
        once: true,
      });
      this.ask(kind, toolUseID, toolName, input);
      this.transcript.setStatus('waiting');
    });
  };

  private ask(
    kind: Held['kind'],
    toolUseId: string,
    tool: string,
    input: Record<string, unknown>,
  ): void {
    if (kind === 'question') {
      this.transcript.append({
        kind,
        toolUseId,
        questions: questionsOf(input),
        answers: null,
      });
      return;
    }
    this.transcript.append({
      kind,
      toolUseId,
      tool,
      summary: summarizeToolInput(input),
      detail: describeToolInput(input),
      decision: null,
    });
  }

  private take(toolUseId: string, kind: Held['kind']): Held | undefined {
    const held = this.held.get(toolUseId);
    if (held === undefined || held.kind !== kind) return undefined;
    this.held.delete(toolUseId);
    return held;
  }

  private recordAnswers(
    toolUseId: string,
    answers: Record<string, string>,
  ): void {
    const asked = this.transcript.find(
      'question',
      (entry) => entry.toolUseId === toolUseId,
    );
    if (asked !== undefined) {
      this.transcript.update(asked.id, (entry) => ({ ...entry, answers }));
    }
  }

  private recordDecision(
    toolUseId: string,
    decision: PermissionDecision,
  ): void {
    const asked = this.transcript.find(
      'permission',
      (entry) => entry.toolUseId === toolUseId,
    );
    if (asked !== undefined) {
      this.transcript.update(asked.id, (entry) => ({ ...entry, decision }));
    }
  }

  private refuse(toolUseId: string): void {
    const held = this.held.get(toolUseId);
    if (held === undefined) return;
    this.held.delete(toolUseId);
    if (held.kind === 'question') this.recordAnswers(toolUseId, {});
    else this.recordDecision(toolUseId, 'deny');
    held.resolve(DENIED);
  }

  private refuseAll(): void {
    for (const toolUseId of this.held.keys()) this.refuse(toolUseId);
  }
}

const DENIED: PermissionResult = {
  behavior: 'deny',
  message: 'The person refused this in the Noesis page.',
};

function decided(held: Held, decision: PermissionDecision): PermissionResult {
  if (decision === 'deny') return DENIED;
  const sessionRules: PermissionUpdate[] =
    decision === 'allowAlways'
      ? held.suggestions.map((rule) =>
          'destination' in rule ? { ...rule, destination: 'session' } : rule,
        )
      : [];
  return {
    behavior: 'allow',
    updatedInput: held.input,
    ...(sessionRules.length > 0 ? { updatedPermissions: sessionRules } : {}),
  };
}

function userMessage(
  message: SendAgentMessage,
  starts: boolean,
): SDKUserMessage {
  const { text, attachments, task } = message;
  return {
    type: 'user',
    message: {
      role: 'user',
      content: promptOf(text, attachments, task, starts),
    },
    parent_tool_use_id: null,
  };
}

function questionsOf(input: Record<string, unknown>): AgentQuestion[] {
  const parsed = z.array(AgentQuestion).safeParse(input.questions);
  return parsed.success ? parsed.data : [];
}
