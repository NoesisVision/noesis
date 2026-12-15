import './boot/process';
import { version } from '../package.json';
import { installLifecycle } from './boot/lifecycle';
import { serveMcp } from './boot/mcp';
import { createServices } from './boot/services';
import { UiHost } from './boot/ui';
import { openWorkspace } from './boot/workspace';

const { config, noesis, session, sessionFiles } = await openWorkspace();
const services = createServices(noesis);
const ui = new UiHost({ config, services });
const lifecycle = installLifecycle({ dispose: release });

const mcp = serveMcp({
  version,
  noesis,
  sessionFiles,
  services,
  onServing: () => ui.start(),
  onStdinEnd: () => void lifecycle.shutdown(),
});

if (process.stdin.isTTY) ui.start();

async function release(): Promise<void> {
  await ui.stop();
  await mcp.close();
  await session.dispose();
}
