import { useEffect, useRef } from 'react';
import { SETUP_PARAM, setupAsked } from '#/features/project/project.model.ts';
import { useStartSetup } from './use-start-setup.ts';

export function useSetupOnOpen(): void {
  const startSetup = useStartSetup();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const stack = setupAsked(window.location.search);
    if (stack === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(SETUP_PARAM);
    window.history.replaceState(window.history.state, '', url);
    startSetup(stack);
  }, [startSetup]);
}
