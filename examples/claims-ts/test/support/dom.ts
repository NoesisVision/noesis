import { GlobalRegistrator } from '@happy-dom/global-registrator';

/*
 * The ui layer's driver renders the page into a DOM; the other layers need
 * none. The backend the page talks to runs in this process, so the runtime
 * keeps its own fetch classes: the DOM's would stand between them.
 */
if (process.env.LAYER === 'ui') {
  const runtime = {
    fetch: globalThis.fetch,
    Request: globalThis.Request,
    Response: globalThis.Response,
    Headers: globalThis.Headers,
    AbortController: globalThis.AbortController,
    AbortSignal: globalThis.AbortSignal,
  };
  GlobalRegistrator.register();
  Object.assign(globalThis, runtime);
}
