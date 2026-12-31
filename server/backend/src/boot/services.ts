import { basename } from 'node:path';
import { GitSourceRepository } from '#backend/adapters/out/scanners/git-source-repository';
import { ServerScanLog } from '#backend/adapters/out/scanners/server-scan-log';
import { ChangesFileRepository } from '#backend/adapters/out/store/changes.repository';
import { DesignBufferFileRepository } from '#backend/adapters/out/store/design-buffer.repository';
import { DesignDocsFileRepository } from '#backend/adapters/out/store/design-docs.repository';
import { DocumentsFileRepository } from '#backend/adapters/out/store/documents.repository';
import { GraphWatcher } from '#backend/adapters/out/store/graph-watcher';
import { ProblemsAndDecisionsFileRepository } from '#backend/adapters/out/store/problems-and-decisions.repository';
import { ScannerSettingsFileRepository } from '#backend/adapters/out/store/scanner-settings.repository';
import { scanningStateOf } from '#backend/adapters/out/store/scanner-settings.repository';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { ViewsFileRepository } from '#backend/adapters/out/store/views.repository';
import type { AgentFiles } from '#backend/app/agent/agent-files';
import type { AgentHost } from '#backend/app/agent/agent-host';
import type { AgentSessionListener } from '#backend/app/agent/agent-transcript';
import { answerAgentQuestionHandler } from '#backend/app/agent/answer-agent-question';
import { changeAgentSettingsHandler } from '#backend/app/agent/change-agent-settings';
import { decideAgentPermissionHandler } from '#backend/app/agent/decide-agent-permission';
import { findAgentSessionHandler } from '#backend/app/agent/find-agent-session';
import { findAgentUsageHandler } from '#backend/app/agent/find-agent-usage';
import { interruptAgentHandler } from '#backend/app/agent/interrupt-agent';
import { joinAgentSessionHandler } from '#backend/app/agent/join-agent-session';
import { sendAgentMessageHandler } from '#backend/app/agent/send-agent-message';
import { uploadAgentFileHandler } from '#backend/app/agent/upload-agent-file';
import { createChangeHandler } from '#backend/app/changes/create-change';
import { deleteChangeHandler } from '#backend/app/changes/delete-change';
import { findChangeHandler } from '#backend/app/changes/find-change';
import { listChangesHandler } from '#backend/app/changes/list-changes';
import { listChangesWithEntriesHandler } from '#backend/app/changes/list-changes-with-entries';
import { updateChangeHandler } from '#backend/app/changes/update-change';
import { type Clock, systemClock } from '#backend/app/clock';
import { findDesignBufferHandler } from '#backend/app/design-buffer/find-design-buffer';
import { updateDesignBufferHandler } from '#backend/app/design-buffer/update-design-buffer';
import { createDesignDocInChangeHandler } from '#backend/app/design-docs/create-design-doc-in-change';
import { findDesignDocHandler } from '#backend/app/design-docs/find-design-doc';
import { findDesignDocDependenciesHandler } from '#backend/app/design-docs/find-design-doc-dependencies';
import { findDesignDocOverlayHandler } from '#backend/app/design-docs/find-design-doc-overlay';
import { listDesignDocsInChangeHandler } from '#backend/app/design-docs/list-design-docs-in-change';
import { updateDesignDocInChangeHandler } from '#backend/app/design-docs/update-design-doc-in-change';
import type { GraphChangeListener } from '#backend/app/graph-changes';
import { createDocumentInChangeHandler } from '#backend/app/information-sources/create-document-in-change';
import { deleteDocumentFromChangeHandler } from '#backend/app/information-sources/delete-document-from-change';
import { findDocumentHandler } from '#backend/app/information-sources/find-document';
import { listDocumentsInChangeHandler } from '#backend/app/information-sources/list-documents-in-change';
import { updateDocumentInChangeHandler } from '#backend/app/information-sources/update-document-in-change';
import { knownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import { checkProjectHandler } from '#backend/app/projects/check-project';
import { listFoldersHandler } from '#backend/app/projects/list-folders';
import { listProjectsHandler } from '#backend/app/projects/list-projects';
import { openProjectHandler } from '#backend/app/projects/open-project';
import type {
  ProjectFolders,
  ProjectServers,
  RecentProjects,
} from '#backend/app/projects/projects';
import { scanSystemModelHandler } from '#backend/app/scanners/scan-system-model';
import { ScannerFactory } from '#backend/app/scanners/scanner-factory';
import { searchHandler } from '#backend/app/search/search';
import { findNewestDependenciesHandler } from '#backend/app/system-model/find-newest-dependencies';
import { findNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';
import { findSystemModelHandler } from '#backend/app/system-model/find-system-model';
import { findViewsHandler } from '#backend/app/views/find-views';
import { saveViewsHandler } from '#backend/app/views/save-views';
import { useViewToolHandler } from '#backend/app/views/use-view-tool';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { codeParserFor } from './code-parsers';

export interface AgentServices {
  host: AgentHost;
  files: AgentFiles;
}

export interface LauncherServices {
  folders: ProjectFolders;
  servers: ProjectServers;
  recent: RecentProjects;
  tabOpened: () => () => void;
}

export function createServices(
  noesis: NoesisDir,
  agent: AgentServices,
  launcher: LauncherServices,
  clock: Clock = systemClock,
) {
  const graph = new GraphWatcher(noesis);
  const changes = new ChangesFileRepository(noesis);
  const designBuffer = new DesignBufferFileRepository(noesis);
  const designDocs = new DesignDocsFileRepository(noesis);
  const documents = new DocumentsFileRepository(noesis);
  const problemsAndDecisions = new ProblemsAndDecisionsFileRepository(noesis);
  const scans = new SystemModelsFileRepository(noesis);
  const systemModels = knownSystemModels(scans, problemsAndDecisions);
  const views = new ViewsFileRepository(noesis);
  return {
    projectName: basename(noesis.root),
    scanningState: () => scanningStateOf(noesis),
    scannerStack: async () =>
      (await launcher.folders.inspect(noesis.root))?.stack ?? null,
    createChange: createChangeHandler(changes, clock),
    updateChange: updateChangeHandler(changes),
    deleteChange: deleteChangeHandler(changes, problemsAndDecisions),
    listChanges: listChangesHandler(changes),
    listChangesWithEntries: listChangesWithEntriesHandler(
      changes,
      designDocs,
      documents,
    ),
    findChange: findChangeHandler(changes),
    createDesignDocInChange: createDesignDocInChangeHandler(
      designDocs,
      changes,
      systemModels,
      problemsAndDecisions,
      clock,
    ),
    updateDesignDocInChange: updateDesignDocInChangeHandler(
      designDocs,
      changes,
      systemModels,
      problemsAndDecisions,
      clock,
    ),
    listDesignDocsInChange: listDesignDocsInChangeHandler(designDocs, changes),
    findDesignDoc: findDesignDocHandler(designDocs, changes),
    findDesignDocOverlay: findDesignDocOverlayHandler(
      designDocs,
      changes,
      systemModels,
    ),
    findDesignDocDependencies: findDesignDocDependenciesHandler(
      designDocs,
      changes,
      systemModels,
    ),
    findDesignBuffer: findDesignBufferHandler(designBuffer),
    updateDesignBuffer: updateDesignBufferHandler(designBuffer, systemModels),
    createDocumentInChange: createDocumentInChangeHandler(
      documents,
      changes,
      clock,
    ),
    updateDocumentInChange: updateDocumentInChangeHandler(documents, changes),
    deleteDocumentFromChange: deleteDocumentFromChangeHandler(
      documents,
      changes,
    ),
    listDocumentsInChange: listDocumentsInChangeHandler(documents, changes),
    findDocument: findDocumentHandler(documents, changes),
    search: searchHandler(),
    scanSystemModel: scanSystemModelHandler(
      new ScannerFactory(
        new ScannerSettingsFileRepository(noesis),
        codeParserFor(noesis),
        new GitSourceRepository(noesis.root),
        clock,
        new ServerScanLog(),
      ),
      scans,
    ),
    findSystemModel: findSystemModelHandler(systemModels),
    findNewestSystemModel: findNewestSystemModelHandler(systemModels),
    findNewestDependencies: findNewestDependenciesHandler(systemModels),
    findViews: findViewsHandler(views),
    saveViews: saveViewsHandler(views),
    useViewTool: useViewToolHandler(
      { systemModels, designDocs, changes },
      views,
      clock,
    ),
    findAgentSession: findAgentSessionHandler(agent.host),
    followAgentSession: (listener: AgentSessionListener) =>
      agent.host.transcript.subscribe(listener),
    sendAgentMessage: sendAgentMessageHandler(agent.host),
    answerAgentQuestion: answerAgentQuestionHandler(agent.host),
    decideAgentPermission: decideAgentPermissionHandler(agent.host),
    interruptAgent: interruptAgentHandler(agent.host),
    changeAgentSettings: changeAgentSettingsHandler(agent.host),
    findAgentUsage: findAgentUsageHandler(agent.host),
    joinAgentSession: joinAgentSessionHandler(agent.host),
    uploadAgentFile: uploadAgentFileHandler(agent.files),
    followGraphChanges: (listener: GraphChangeListener) =>
      graph.follow(listener),
    tabOpened: launcher.tabOpened,
    listProjects: listProjectsHandler(
      noesis.root,
      launcher.recent,
      launcher.servers,
    ),
    checkProject: checkProjectHandler(launcher.folders),
    listFolders: listFoldersHandler(launcher.folders),
    openProject: openProjectHandler(
      noesis.root,
      launcher.folders,
      launcher.servers,
      launcher.recent,
    ),
  };
}

export type Services = ReturnType<typeof createServices>;
