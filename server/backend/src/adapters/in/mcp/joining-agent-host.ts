import type { AgentHost } from '#backend/app/agent/agent-host';
import type { PermissionDecision } from '#backend/app/agent/agent-session';
import type {
  AgentUsage,
  ChangeAgentSettings,
} from '#backend/app/agent/agent-settings';
import type { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { SendAgentMessage } from '#backend/app/agent/send-agent-message';
import type { AttachedAgentHost } from './attached-agent-host';
import type { ChannelLink } from './channel-link';
import { REPLY_TO_NOESIS_PAGE } from './tool-names';
import type { PageReplies } from './tools/reply-to-noesis-page.tool';

const JOIN_WAIT_MS = 20_000;

export const JOIN_COMMAND =
  'claude --dangerously-load-development-channels plugin:noesis@noesis';

const READY = 'ready';

const LEFT_OWN_NOTE =
  'The Claude Code session in your terminal answered, so the session this page had started is stopped. Send again what it had not finished.';

const JOIN_PROMPT = `The Noesis page has just opened in the browser. To show it that you can hear it, call ${REPLY_TO_NOESIS_PAGE} with the text "${READY}" and nothing else. Do not answer this message in the terminal.`;

export interface JoiningOptions {
  transcript: AgentTranscript;
  attached: AttachedAgentHost;
  channel: ChannelLink;
  own: () => AgentHost;
  waitMs?: number;
}

export class JoiningAgentHost implements AgentHost, PageReplies {
  readonly transcript: AgentTranscript;
  private readonly attached: AttachedAgentHost;
  private readonly channel: ChannelLink;
  private readonly makeOwn: () => AgentHost;
  private readonly waitMs: number;
  private own: AgentHost | null = null;
  private current: AgentHost;
  private check: Promise<void> | null = null;
  private settle: (() => void) | null = null;

  constructor(options: JoiningOptions) {
    this.transcript = options.transcript;
    this.attached = options.attached;
    this.channel = options.channel;
    this.makeOwn = options.own;
    this.waitMs = options.waitMs ?? JOIN_WAIT_MS;
    this.current = options.attached;
  }

  join(): void {
    this.check ??= this.checkJoined();
  }

  reply(text: string): void {
    this.joined();
    if (text.replace(/[^a-z]/gi, '').toLowerCase() !== READY)
      this.attached.reply(text);
  }

  async send(message: SendAgentMessage): Promise<void> {
    this.join();
    await this.check;
    await this.current.send(message);
  }

  answer(toolUseId: string, answers: Record<string, string>): Promise<void> {
    return this.current.answer(toolUseId, answers);
  }

  decide(toolUseId: string, decision: PermissionDecision): Promise<void> {
    return this.current.decide(toolUseId, decision);
  }

  interrupt(): Promise<void> {
    return this.current.interrupt();
  }

  configure(change: ChangeAgentSettings): Promise<void> {
    return this.current.configure(change);
  }

  usage(): Promise<AgentUsage | null> {
    return this.current.usage();
  }

  async stop(): Promise<void> {
    this.settle?.();
    await this.own?.stop();
  }

  private async checkJoined(): Promise<void> {
    this.transcript.setMode('joining');
    const heard = new Promise<void>((resolve) => {
      this.settle = resolve;
    });
    const delivered = await this.channel.notify(JOIN_PROMPT, { kind: 'join' });
    if (delivered) {
      const timer = setTimeout(() => this.settle?.(), this.waitMs);
      await heard;
      clearTimeout(timer);
    }
    this.settle = null;
    if (this.transcript.view().mode !== 'joined') this.fallBack();
  }

  private joined(): void {
    this.settle?.();
    if (this.transcript.view().mode === 'joined') return;
    this.current = this.attached;
    this.leaveOwn();
    this.transcript.setSettings(null);
    this.transcript.setMode('joined');
  }

  private leaveOwn(): void {
    if (this.own === null) return;
    const { status } = this.transcript.view();
    void this.own.stop();
    this.own = null;
    if (status === 'working' || status === 'waiting')
      this.transcript.note(LEFT_OWN_NOTE);
    this.transcript.setStatus('idle');
  }

  private fallBack(): void {
    this.own ??= this.makeOwn();
    this.current = this.own;
    this.own.join();
    this.transcript.setMode('own', JOIN_COMMAND);
  }
}
