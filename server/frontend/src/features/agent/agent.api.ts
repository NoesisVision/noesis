import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '#/shared/api/client.ts';
import { uiLogger } from '#/shared/logging.ts';
import type {
  AgentAttachment,
  AgentSession,
  PermissionDecision,
} from '#backend/app/agent/agent-session.ts';
import type { ChangeAgentSettings } from '#backend/app/agent/agent-settings.ts';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';
import {
  isTextFile,
  MAX_ATTACHMENT_BYTES,
  safeFileName,
} from './agent.model.ts';

const log = uiLogger('agent');

const AGENT_KEY = ['agent'] as const;
const AGENT_EVENTS_URL = '/ui/agent/events';

const agentSession = queryOptions({
  queryKey: AGENT_KEY,
  queryFn: async ({ signal }): Promise<AgentSession> => {
    const data = await api.agent.$get({}, { init: { signal } });
    return data.session;
  },
  staleTime: 'static',
});

export function useAgentSession() {
  const queryClient = useQueryClient();
  const query = useQuery(agentSession);
  useEffect(() => {
    const source = new EventSource(AGENT_EVENTS_URL);
    source.addEventListener('session', (event: MessageEvent<string>) => {
      queryClient.setQueryData(
        AGENT_KEY,
        JSON.parse(event.data) as AgentSession,
      );
    });
    source.onerror = () => {
      log.warn('the agent event stream dropped; the browser reconnects it');
    };
    return () => source.close();
  }, [queryClient]);
  return query;
}

interface SentMessage {
  text: string;
  attachments: AgentAttachment[];
  task: AgentTask | undefined;
}

export function useSendAgentMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: SentMessage) => {
      const data = await api.agent.messages.$post({ json: message });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

export function useAnswerAgentQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (answer: {
      toolUseId: string;
      answers: Record<string, string>;
    }) => {
      const data = await api.agent.answers.$post({ json: answer });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

export function useDecideAgentPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (decision: {
      toolUseId: string;
      decision: PermissionDecision;
    }) => {
      const data = await api.agent.decisions.$post({ json: decision });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

export function useJoinAgentSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const data = await api.agent.join.$post({ json: {} });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

export function useInterruptAgent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const data = await api.agent.interrupt.$post({ json: {} });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

export function useChangeAgentSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: ChangeAgentSettings) => {
      const data = await api.agent.settings.$post({ json: change });
      return data.session;
    },
    onSuccess: (session) => queryClient.setQueryData(AGENT_KEY, session),
  });
}

const USAGE_KEY = ['agent-usage'] as const;

/** What the session has used, while it is in sight: asked again each minute and whenever a turn ends. */
export function useAgentUsage(turnEnded: boolean, inSight: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (turnEnded) void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
  }, [turnEnded, queryClient]);
  return useQuery({
    queryKey: USAGE_KEY,
    queryFn: async ({ signal }) => {
      const data = await api.agent.usage.$get({}, { init: { signal } });
      return data.usage;
    },
    refetchInterval: 60_000,
    enabled: inSight,
  });
}

class AttachmentTooLargeError extends Error {
  constructor(name: string) {
    super(`${name} is larger than 3 MiB.`);
    this.name = 'AttachmentTooLargeError';
  }
}

export function useUploadAgentFile() {
  return useMutation({
    mutationFn: async (file: File): Promise<AgentAttachment> => {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        throw new AttachmentTooLargeError(file.name);
      }
      const text = isTextFile(file);
      const data = await api.agent.files.$post({
        json: {
          name: safeFileName(file.name),
          encoding: text ? 'utf8' : 'base64',
          content: text ? await file.text() : await base64Of(file),
        },
      });
      return data.attachment;
    },
  });
}

async function base64Of(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const slice = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += slice) {
    binary += String.fromCharCode(...bytes.subarray(i, i + slice));
  }
  return btoa(binary);
}
