import { join } from 'node:path';
import type { ServerConfig } from '#backend/platform/config/config';
import { StaticAssets } from '#backend/platform/http/static-assets';
import { serverLogger } from '#backend/platform/logging/logging';
import { createApp } from './app';
import { openBrowser } from './browser';
import { production } from './process';
import type { Services } from './services';

const log = serverLogger('ui');

type UiServer = ReturnType<typeof Bun.serve>;

export interface UiHostOptions {
  config: ServerConfig;
  services: Services;
  onListening: (port: number) => void;
}

export class UiHost {
  private readonly options: UiHostOptions;
  private server: Promise<UiServer | null> | undefined;
  private stopped = false;

  constructor(options: UiHostOptions) {
    this.options = options;
  }

  start(): void {
    if (this.stopped) return;
    this.server ??= this.open().catch((error: unknown) => {
      log.error('the ui did not start: {error}', { error: String(error) });
      return null;
    });
  }

  async stop(): Promise<void> {
    this.stopped = true;
    const server = this.server === undefined ? null : await this.server;
    await server?.stop();
  }

  private async open(): Promise<UiServer> {
    const { config, services } = this.options;
    const app = createApp(services);

    const uiDirectory = this.uiDirectory();
    const ui = new StaticAssets(uiDirectory);
    if (!(await ui.exists())) {
      log.warn('no built page in {path}; run the build or use `bun run dev`', {
        path: uiDirectory,
      });
    }

    const server = Bun.serve({
      port: config.port,
      hostname: '127.0.0.1',
      idleTimeout: 60,
      routes: {
        '/ui/*': app.fetch,
        '/internal/*': app.fetch,
        '/*': (request: Request) => ui.respond(request),
      },
      fetch: app.fetch,
    });
    const port = server.port ?? config.port;
    this.options.onListening(port);
    const url = `http://localhost:${port}/`;
    log.info('listening on {url}', { url });
    if (config.openBrowser) openBrowser(url);
    return server;
  }

  private uiDirectory(): string {
    return production
      ? join(import.meta.dir, 'ui')
      : join(import.meta.dir, '../../../frontend/dist');
  }
}
