import './boot/process';
import { basename } from 'node:path';
import { version } from '../package.json';
import { TabPresence } from './adapters/in/ui/events/tab-presence';
import { FileProjectFolders } from './adapters/out/store/project-folders';
import { FileProjectServers } from './adapters/out/store/project-servers';
import { FileRecentProjects } from './adapters/out/store/recent-projects';
import { systemClock } from './app/clock';
import { bootAgent } from './boot/agent';
import { installLifecycle } from './boot/lifecycle';
import { serveMcp } from './boot/mcp';
import { startedByOf } from './boot/mode';
import { createServices } from './boot/services';
import { UiHost } from './boot/ui';
import { openWorkspace } from './boot/workspace';
import { MachineDir } from './platform/files/machine-dir';

const IDLE_EXIT_MS = 30 * 60 * 1000;

const { config, noesis, session, sessionFiles } = await openWorkspace();
const startedBy = startedByOf(config, process.stdin.isTTY === true);
const machine = new MachineDir();
const servers = new FileProjectServers(machine, {
  executable: process.execPath,
  script: Bun.main,
});
const presence = new TabPresence(IDLE_EXIT_MS, () => {
  if (startedBy === 'launcher') void lifecycle.shutdown();
});
const agent = bootAgent({ noesis, sessionDir: session.path, startedBy });
const services = createServices(noesis, agent, {
  folders: new FileProjectFolders(machine.home),
  servers,
  recent: new FileRecentProjects(machine, systemClock),
  tabOpened: () => presence.opened(),
});
const ui = new UiHost({
  config,
  services,
  onListening: (port) =>
    servers.register({
      root: noesis.root,
      name: basename(noesis.root),
      port,
      pid: process.pid,
      startedBy,
      startedAt: systemClock.now(),
    }),
});
const lifecycle = installLifecycle({ dispose: release });

const mcp =
  startedBy === 'launcher'
    ? null
    : serveMcp({
        version,
        noesis,
        sessionFiles,
        services,
        channel: agent.channel,
        page: agent.page,
        onServing: () => ui.start(),
        onStdinEnd: () => void lifecycle.shutdown(),
      });

if (startedBy !== 'claude-code') ui.start();

async function release(): Promise<void> {
  presence.stop();
  await agent.host.stop();
  await servers.unregister(process.pid);
  await ui.stop();
  await mcp?.close();
  await session.dispose();
}
