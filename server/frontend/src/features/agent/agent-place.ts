import { useQuery } from '@tanstack/react-query';
import { useMatch, useParams } from '@tanstack/react-router';
import { currentProject } from '#/features/project/project.api.ts';
import { explorationPlace } from '#/features/system-model/exploration-place.ts';
import { useStoreValue } from '#/shared/store.ts';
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
  const exploring = useStoreValue(explorationPlace, (place) => place);
  const task = (): AgentTask | undefined => {
    if (exploring !== null) return { kind: 'views', ...exploring } as AgentTask;
    if (changeId !== undefined) {
      return {
        kind: 'design',
        change: changeId,
        ...(docId === undefined ? {} : { designDoc: docId }),
      } as AgentTask;
    }
    return undefined;
  };
  return { shown: !onSystemModel || exploring !== null, task };
}

export function useAgentTask(): () => AgentTask | undefined {
  const { task: onPage } = useAgentPlace();
  const { data: session } = useAgentSession();
  const { data: project } = useQuery(currentProject);
  return () =>
    taskToSend(onPage(), lastTaskOf(session?.entries ?? []), project?.scanning);
}
