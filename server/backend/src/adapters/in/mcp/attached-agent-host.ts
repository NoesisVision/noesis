import type { AgentHost } from '#backend/app/agent/agent-host';
import { promptOf, startsTask } from '#backend/app/agent/agent-task';
import type { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { SendAgentMessage } from '#backend/app/agent/send-agent-message';
import { serverLogger } from '#backend/platform/logging/logging';
import type { ChannelLink } from './channel-link';
import { REPLY_TO_NOESIS_PAGE } from './tool-names';

const log = serverLogger('agent');

export class AttachedAgentHost implements AgentHost {
  readonly transcript: AgentTranscript;
  private readonly channel: ChannelLink;

  constructor(transcript: AgentTranscript, channel: ChannelLink) {
    this.transcript = transcript;
    this.channel = channel;
  }

  join(): void {}

  async send(message: SendAgentMessage): Promise<void> {
    const starts = startsTask(message.task, this.transcript.lastTask());
    log.info('the page asked the terminal {text} on {task}', {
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
    this.transcript.setStatus('working');
    const delivered = await this.channel.notify(content(message, starts), {
      reply_tool: REPLY_TO_NOESIS_PAGE,
    });
    if (!delivered) {
      this.transcript.setStatus('idle');
      this.transcript.note(
        'The Claude Code session is not connected to Noesis any more; the message went nowhere.',
        'error',
      );
    }
  }

  reply(text: string): void {
    this.transcript.append({ kind: 'assistant', text, streaming: false });
    this.transcript.setStatus('idle');
  }

  answer(): Promise<void> {
    return Promise.resolve();
  }

  decide(): Promise<void> {
    return Promise.resolve();
  }

  interrupt(): Promise<void> {
    return Promise.resolve();
  }

  configure(): Promise<void> {
    return Promise.resolve();
  }

  usage(): Promise<null> {
    return Promise.resolve(null);
  }

  stop(): Promise<void> {
    return Promise.resolve();
  }
}

function content(message: SendAgentMessage, starts: boolean): string {
  const { text, attachments, task } = message;
  return [
    promptOf(text, attachments, task, starts),
    '',
    `Answer the person in the page with ${REPLY_TO_NOESIS_PAGE}.`,
  ].join('\n');
}
