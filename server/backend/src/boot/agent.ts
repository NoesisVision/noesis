import { dirname, join } from 'node:path';
import { AttachedAgentHost } from '#backend/adapters/in/mcp/attached-agent-host';
import { ChannelLink } from '#backend/adapters/in/mcp/channel-link';
import { JoiningAgentHost } from '#backend/adapters/in/mcp/joining-agent-host';
import type { AttachedPage } from '#backend/adapters/in/mcp/mcp-server';
import {
  DELETE_CHANGE,
  GET_DESIGN_BUFFER,
  GET_DESIGN_DOC_IN_CHANGE,
  GET_DOCUMENT_IN_CHANGE,
  GET_NEWEST_SYSTEM_MODEL,
  GET_SYSTEM_MODEL,
  LIST_CHANGES,
  LIST_DESIGN_DOCS_IN_CHANGE,
  LIST_DOCUMENTS_IN_CHANGE,
} from '#backend/adapters/in/mcp/tool-names';
import { ClaudeCodeAgentHost } from '#backend/adapters/out/agent/claude-code-agent-host';
import { SessionAgentFiles } from '#backend/adapters/out/agent/session-agent-files';
import { NOESIS_TOOL_PREFIX } from '#backend/adapters/out/agent/tool-policy';
import type { AgentFiles } from '#backend/app/agent/agent-files';
import type { AgentHost } from '#backend/app/agent/agent-host';
import { AgentTranscript } from '#backend/app/agent/agent-transcript';
import { type Clock, systemClock } from '#backend/app/clock';
import type { ServerStartedBy } from '#backend/app/projects/projects';
import { VIEW_TOOLS } from '#backend/app/views/view-desk';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { production } from './process';

const NO_CLAUDE =
  'No `claude` on PATH. Install Claude Code and log in, then start Noesis again.';

function allowedTools(pluginRoot: string): string[] {
  return [
    'Read(./**)',
    `Read(//${pluginRoot}/**)`,
    'Glob',
    'Grep',
    'Write(.noesis/sessions/**)',
    'Edit(.noesis/sessions/**)',
    ...[
      LIST_CHANGES,
      LIST_DOCUMENTS_IN_CHANGE,
      GET_DOCUMENT_IN_CHANGE,
      LIST_DESIGN_DOCS_IN_CHANGE,
      GET_DESIGN_DOC_IN_CHANGE,
      GET_DESIGN_BUFFER,
      GET_SYSTEM_MODEL,
      GET_NEWEST_SYSTEM_MODEL,
      ...Object.keys(VIEW_TOOLS),
    ].map((tool) => `${NOESIS_TOOL_PREFIX}${tool}`),
  ];
}

export interface AgentBootOptions {
  noesis: NoesisDir;
  sessionDir: string;
  startedBy: ServerStartedBy;
  clock?: Clock;
}

export interface AgentBoot {
  host: AgentHost;
  files: AgentFiles;
  channel: ChannelLink | null;
  page: AttachedPage | null;
}

export function bootAgent(options: AgentBootOptions): AgentBoot {
  const { noesis, sessionDir, startedBy, clock = systemClock } = options;
  const files = new SessionAgentFiles(sessionDir);
  if (startedBy !== 'claude-code') {
    const transcript = new AgentTranscript('own', 'idle', clock);
    return {
      host: ownSession(transcript, noesis),
      files,
      channel: null,
      page: null,
    };
  }
  const transcript = new AgentTranscript('joining', 'idle', clock);
  const channel = new ChannelLink();
  const host = new JoiningAgentHost({
    transcript,
    channel,
    attached: new AttachedAgentHost(transcript, channel),
    own: () => ownSession(transcript, noesis),
  });
  return { host, files, channel, page: { replies: host, transcript } };
}

function ownSession(transcript: AgentTranscript, noesis: NoesisDir): AgentHost {
  const claudeExecutable = Bun.which('claude');
  if (claudeExecutable === null) {
    transcript.setStatus('failed', NO_CLAUDE);
    return idle(transcript);
  }
  const plugin = pluginRoot();
  return new ClaudeCodeAgentHost({
    transcript,
    cwd: noesis.root,
    claudeExecutable,
    pluginRoot: plugin,
    asksFirst: [DELETE_CHANGE],
    env: agentEnvOf(
      process.env,
      production ? null : join(import.meta.dir, '../main.ts'),
    ),
    allowedTools: allowedTools(plugin),
  });
}

function pluginRoot(): string {
  return production
    ? dirname(import.meta.dir)
    : join(import.meta.dir, '../../../../plugins/claude-code');
}

const SERVER_ONLY = new Set(['NOESIS_MODE', 'PORT']);

export function agentEnvOf(
  inherited: NodeJS.ProcessEnv,
  serviceEntry: string | null,
): Record<string, string> {
  const kept = Object.entries(inherited).filter(
    (entry): entry is [string, string] =>
      entry[1] !== undefined && !SERVER_ONLY.has(entry[0]),
  );
  return {
    ...Object.fromEntries(kept),
    NOESIS_OPEN_BROWSER: '0',
    ...(serviceEntry === null ? {} : { NOESIS_SERVICE_ENTRY: serviceEntry }),
  };
}

function idle(transcript: AgentTranscript): AgentHost {
  const nothing = () => Promise.resolve();
  return {
    transcript,
    join: () => undefined,
    send: nothing,
    answer: nothing,
    decide: nothing,
    interrupt: nothing,
    configure: nothing,
    usage: () => Promise.resolve(null),
    stop: nothing,
  };
}
