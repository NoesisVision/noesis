import { useMatch, useParams } from '@tanstack/react-router';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';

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
