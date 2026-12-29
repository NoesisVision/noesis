import type { AgentFiles } from '#backend/app/agent/agent-files';
import type { AgentHost } from '#backend/app/agent/agent-host';
import type { PermissionDecision } from '#backend/app/agent/agent-session';
import type { ChangeAgentSettings } from '#backend/app/agent/agent-settings';
import { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { SendAgentMessage } from '#backend/app/agent/send-agent-message';
import type { Clock } from '#backend/app/clock';

export interface FakeAgent {
  host: AgentHost;
  files: AgentFiles;
  sent: SendAgentMessage[];
  answered: { toolUseId: string; answers: Record<string, string> }[];
  decided: { toolUseId: string; decision: PermissionDecision }[];
  configured: ChangeAgentSettings[];
  interrupted: number;
  stopped: number;
  joined: number;
  saved: { name: string; bytes: Uint8Array }[];
}

export function fakeAgent(clock: Clock): FakeAgent {
  const transcript = new AgentTranscript('own', 'idle', clock);
  const fake: FakeAgent = {
    sent: [],
    answered: [],
    decided: [],
    configured: [],
    interrupted: 0,
    stopped: 0,
    saved: [],
    joined: 0,
    host: {
      transcript,
      join: () => {
        fake.joined += 1;
      },
      send: (message) => {
        fake.sent.push(message);
        transcript.append({
          kind: 'user',
          text: message.text,
          attachments: message.attachments,
          task: message.task ?? null,
          starts: message.task !== undefined,
        });
        return Promise.resolve();
      },
      answer: (toolUseId, answers) => {
        fake.answered.push({ toolUseId, answers });
        return Promise.resolve();
      },
      decide: (toolUseId, decision) => {
        fake.decided.push({ toolUseId, decision });
        return Promise.resolve();
      },
      configure: (change) => {
        fake.configured.push(change);
        return Promise.resolve();
      },
      usage: () => Promise.resolve(null),
      interrupt: () => {
        fake.interrupted += 1;
        return Promise.resolve();
      },
      stop: () => {
        fake.stopped += 1;
        return Promise.resolve();
      },
    },
    files: {
      save: (name, bytes) => {
        fake.saved.push({ name, bytes });
        return Promise.resolve(`/scratch/uploads/${name}`);
      },
    },
  };
  return fake;
}
