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
      let gone = false;
      let left = (): void => undefined;
      const leaving = new Promise<void>((resolve) => {
        left = resolve;
      });
      const leave = () => {
        if (gone) return;
        gone = true;
        clearInterval(beat);
        unfollow();
        closeTab();
        left();
      };
      stream.onAbort(leave);
      c.req.raw.signal.addEventListener('abort', leave, { once: true });
      await stream.write(': open\n\n');
      if (stream.aborted || c.req.raw.signal.aborted) leave();
      await leaving;
    }),
  );
}
