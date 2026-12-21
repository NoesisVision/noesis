import { useQuery } from '@tanstack/react-query';
import { useMatch, useParams } from '@tanstack/react-router';
import { currentProject } from '#/features/project/project.api.ts';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';
import { useAgentSession } from './agent.api.ts';
import { lastTaskOf, taskToSend } from './agent.model.ts';

export function useAgentPlace(): {
  shown: boolean;
  task: () => AgentTask | undefined;
} {
  const { changeId, docId } = useParams({ strict: false });
  const onSystemModel =
    useMatch({ from: '/_shell/system-model', shouldThrow: false }) !==
    undefined;
  const task = (): AgentTask | undefined => {
    if (changeId !== undefined) {
      return {
        kind: 'design',
        change: changeId,
        ...(docId === undefined ? {} : { designDoc: docId }),
      } as AgentTask;
    }
    return undefined;
  };
  return { shown: !onSystemModel, task };
}

export function useAgentTask(): () => AgentTask | undefined {
  const { task: onPage } = useAgentPlace();
  const { data: session } = useAgentSession();
  const { data: project } = useQuery(currentProject);
  return () =>
    taskToSend(onPage(), lastTaskOf(session?.entries ?? []), project?.scanning);
}
