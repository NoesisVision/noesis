import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { GraphChangeListener } from '#backend/app/graph-changes';

const BEAT_MS = 20_000;

export interface EventsDeps {
  followGraphChanges: (listener: GraphChangeListener) => () => void;
  tabOpened: () => () => void;
}

export function createEventsApp(deps: EventsDeps) {
  const { followGraphChanges, tabOpened } = deps;

  return new Hono().get('/', (c) =>
    streamSSE(c, async (stream) => {
      const closeTab = tabOpened();
      const unfollow = followGraphChanges(
        (part) =>
          void stream
            .writeSSE({ event: 'changed', data: JSON.stringify({ part }) })
            .catch(() => undefined),
      );
      const beat = setInterval(() => void stream.write(': beat\n\n'), BEAT_MS);
      await stream.write(': open\n\n');
      await new Promise<void>((resolve) => {
        let left = false;
        const leave = () => {
          if (left) return;
          left = true;
          clearInterval(beat);
          unfollow();
          closeTab();
          resolve();
        };
        stream.onAbort(leave);
        c.req.raw.signal.addEventListener('abort', leave, { once: true });
      });
    }),
  );
}
