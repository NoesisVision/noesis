import { useEffect, useRef } from 'react';
import { SETUP_PARAM, setupAsked } from '#/features/project/project.model.ts';
import { useAgentPanel } from './agent-panel-context.tsx';
import { useSendAgentMessage } from './agent.api.ts';

const SETUP_REQUEST = 'Set up scanning for this project.';

export function useSetupOnOpen(): void {
  const { open } = useAgentPanel();
  const { mutate: send } = useSendAgentMessage();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const stack = setupAsked(window.location.search);
    if (stack === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(SETUP_PARAM);
    window.history.replaceState(window.history.state, '', url);
    open();
    send({
      text: SETUP_REQUEST,
      attachments: [],
      task: { kind: 'setup', stack },
    });
  }, [open, send]);
}
