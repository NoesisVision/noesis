import './boot/process';
import { version } from '../package.json';
import { bootAgent } from './boot/agent';
import { installLifecycle } from './boot/lifecycle';
import { serveMcp } from './boot/mcp';
import { createServices } from './boot/services';
import { UiHost } from './boot/ui';
import { openWorkspace } from './boot/workspace';

const startedByPerson = process.stdin.isTTY === true;

const { config, noesis, session, sessionFiles } = await openWorkspace();
const agent = bootAgent({
  noesis,
  sessionDir: session.path,
  embedded: startedByPerson,
});
const services = createServices(noesis, agent);
const ui = new UiHost({ config, services });
const lifecycle = installLifecycle({ dispose: release });

const mcp = serveMcp({
  version,
  noesis,
  sessionFiles,
  services,
  channel: agent.channel,
  replies: agent.replies,
  onServing: () => ui.start(),
  onStdinEnd: () => void lifecycle.shutdown(),
});

if (startedByPerson) ui.start();

async function release(): Promise<void> {
  await agent.host.stop();
  await ui.stop();
  await mcp.close();
  await session.dispose();
}
