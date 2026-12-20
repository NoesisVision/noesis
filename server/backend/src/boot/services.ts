import { basename } from 'node:path';
import { ClaudeCodeViewAgent } from '#backend/adapters/out/agent/claude-code-view-agent';
import { GitSourceRepository } from '#backend/adapters/out/scanners/git-source-repository';
import { ServerScanLog } from '#backend/adapters/out/scanners/server-scan-log';
import { ChangesFileRepository } from '#backend/adapters/out/store/changes.repository';
import { DesignDocsFileRepository } from '#backend/adapters/out/store/design-docs.repository';
import { DocumentsFileRepository } from '#backend/adapters/out/store/documents.repository';
import { ScannerSettingsFileRepository } from '#backend/adapters/out/store/scanner-settings.repository';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { ViewsFileRepository } from '#backend/adapters/out/store/views.repository';
import { createChangeHandler } from '#backend/app/changes/create-change';
import { deleteChangeHandler } from '#backend/app/changes/delete-change';
import { findChangeHandler } from '#backend/app/changes/find-change';
import { listChangesHandler } from '#backend/app/changes/list-changes';
import { listChangesWithEntriesHandler } from '#backend/app/changes/list-changes-with-entries';
import { updateChangeHandler } from '#backend/app/changes/update-change';
import { type Clock, systemClock } from '#backend/app/clock';
import { createDesignDocInChangeHandler } from '#backend/app/design-docs/create-design-doc-in-change';
import { findDesignDocHandler } from '#backend/app/design-docs/find-design-doc';
import { findDesignDocDependenciesHandler } from '#backend/app/design-docs/find-design-doc-dependencies';
import { findDesignDocOverlayHandler } from '#backend/app/design-docs/find-design-doc-overlay';
import { listDesignDocsInChangeHandler } from '#backend/app/design-docs/list-design-docs-in-change';
import { updateDesignDocInChangeHandler } from '#backend/app/design-docs/update-design-doc-in-change';
import { createDocumentInChangeHandler } from '#backend/app/information-sources/create-document-in-change';
import { deleteDocumentFromChangeHandler } from '#backend/app/information-sources/delete-document-from-change';
import { findDocumentHandler } from '#backend/app/information-sources/find-document';
import { listDocumentsInChangeHandler } from '#backend/app/information-sources/list-documents-in-change';
import { updateDocumentInChangeHandler } from '#backend/app/information-sources/update-document-in-change';
import { scanSystemModelHandler } from '#backend/app/scanners/scan-system-model';
import { ScannerFactory } from '#backend/app/scanners/scanner-factory';
import { searchHandler } from '#backend/app/search/search';
import { findNewestDependenciesHandler } from '#backend/app/system-model/find-newest-dependencies';
import { findNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';
import { askViewAgentHandler } from '#backend/app/views/ask-view-agent';
import { findViewsHandler } from '#backend/app/views/find-views';
import { saveViewsHandler } from '#backend/app/views/save-views';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import { codeParserFor } from './code-parsers';

export function createServices(noesis: NoesisDir, clock: Clock = systemClock) {
  const changes = new ChangesFileRepository(noesis);
  const designDocs = new DesignDocsFileRepository(noesis);
  const documents = new DocumentsFileRepository(noesis);
  const systemModels = new SystemModelsFileRepository(noesis);
  const views = new ViewsFileRepository(noesis);
  return {
    projectName: basename(noesis.root),
    createChange: createChangeHandler(changes, clock),
    updateChange: updateChangeHandler(changes),
    deleteChange: deleteChangeHandler(changes),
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
      clock,
    ),
    updateDesignDocInChange: updateDesignDocInChangeHandler(
      designDocs,
      changes,
      systemModels,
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
      systemModels,
    ),
    findNewestSystemModel: findNewestSystemModelHandler(systemModels),
    findNewestDependencies: findNewestDependenciesHandler(systemModels),
    findViews: findViewsHandler(views),
    saveViews: saveViewsHandler(views),
    askViewAgent: askViewAgentHandler(
      systemModels,
      new ClaudeCodeViewAgent(noesis),
    ),
  };
}

export type Services = ReturnType<typeof createServices>;
