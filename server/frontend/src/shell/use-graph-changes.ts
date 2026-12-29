import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { uiLogger } from '#/shared/logging.ts';
import type { GraphPart } from '#backend/app/graph-changes.ts';

const log = uiLogger('events');

const EVENTS_URL = '/ui/events';

export function useGraphChanges(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const source = new EventSource(EVENTS_URL);
    source.addEventListener('changed', (event: MessageEvent<string>) => {
      const { part } = JSON.parse(event.data) as { part: GraphPart };
      void queryClient.invalidateQueries({ queryKey: [part] });
    });
    source.onerror = () => {
      log.warn('the change stream dropped; the browser reconnects it');
    };
    return () => source.close();
  }, [queryClient]);
}
