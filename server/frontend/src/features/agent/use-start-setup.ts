import { useCallback } from 'react';
import type { ScannerStack } from '#backend/app/scanners/scanner-setup.ts';
import { useAgentPanel } from './agent-panel-context.tsx';
import { useSendAgentMessage } from './agent.api.ts';

const SETUP_REQUEST = 'Set up scanning for this project.';

export function useStartSetup(): (stack: ScannerStack) => void {
  const { open } = useAgentPanel();
  const { mutate: send } = useSendAgentMessage();
  return useCallback(
    (stack: ScannerStack) => {
      open();
      send({
        text: SETUP_REQUEST,
        attachments: [],
        task: { kind: 'setup', stack },
      });
    },
    [open, send],
  );
}
