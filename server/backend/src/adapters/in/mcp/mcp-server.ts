import { McpServer } from '@modelcontextprotocol/server';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import type { AgentTranscript } from '#backend/app/agent/agent-transcript';
import type { CreateChangeHandler } from '#backend/app/changes/create-change';
import type { DeleteChangeHandler } from '#backend/app/changes/delete-change';
import type { ListChangesHandler } from '#backend/app/changes/list-changes';
import type { UpdateChangeHandler } from '#backend/app/changes/update-change';
import type { FindDesignBufferHandler } from '#backend/app/design-buffer/find-design-buffer';
import type { UpdateDesignBufferHandler } from '#backend/app/design-buffer/update-design-buffer';
import type { CreateDesignDocInChangeHandler } from '#backend/app/design-docs/create-design-doc-in-change';
import type { FindDesignDocHandler } from '#backend/app/design-docs/find-design-doc';
import type { FindDesignDocDependenciesHandler } from '#backend/app/design-docs/find-design-doc-dependencies';
import type { ListDesignDocsInChangeHandler } from '#backend/app/design-docs/list-design-docs-in-change';
import type { UpdateDesignDocInChangeHandler } from '#backend/app/design-docs/update-design-doc-in-change';
import type { CreateDocumentInChangeHandler } from '#backend/app/information-sources/create-document-in-change';
import type { FindDocumentHandler } from '#backend/app/information-sources/find-document';
import type { ListDocumentsInChangeHandler } from '#backend/app/information-sources/list-documents-in-change';
import type { UpdateDocumentInChangeHandler } from '#backend/app/information-sources/update-document-in-change';
import type { ScanSystemModelHandler } from '#backend/app/scanners/scan-system-model.port';
import type { FindNewestDependenciesHandler } from '#backend/app/system-model/find-newest-dependencies';
import type { FindNewestSystemModelHandler } from '#backend/app/system-model/find-newest-system-model';
import type { FindSystemModelHandler } from '#backend/app/system-model/find-system-model';
import type { UseViewToolHandler } from '#backend/app/views/use-view-tool';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';
import type { ToolRegistration } from './tool';
import { REPLY_TO_NOESIS_PAGE } from './tool-names';
import { watchedBy } from './tool-watch';
import { createChangeTool } from './tools/create-change.tool';
import { createDesignDocInChangeTool } from './tools/create-design-doc-in-change.tool';
import { createDocumentInChangeTool } from './tools/create-document-in-change.tool';
import { deleteChangeTool } from './tools/delete-change.tool';
import { getDesignBufferTool } from './tools/get-design-buffer.tool';
import { getDesignDocDependenciesInChangeTool } from './tools/get-design-doc-dependencies-in-change.tool';
import { getDesignDocInChangeTool } from './tools/get-design-doc-in-change.tool';
import { getDocumentInChangeTool } from './tools/get-document-in-change.tool';
import { getNewestDependenciesTool } from './tools/get-newest-dependencies.tool';
import { getNewestSystemModelTool } from './tools/get-newest-system-model.tool';
import { getSystemModelTool } from './tools/get-system-model.tool';
import { listChangesTool } from './tools/list-changes.tool';
import { listDesignDocsInChangeTool } from './tools/list-design-docs-in-change.tool';
import { listDocumentsInChangeTool } from './tools/list-documents-in-change.tool';
import {
  type PageReplies,
  replyToNoesisPageTool,
} from './tools/reply-to-noesis-page.tool';
import { scanSystemModelTool } from './tools/scan-system-model.tool';
import { updateChangeTool } from './tools/update-change.tool';
import { updateDesignBufferTool } from './tools/update-design-buffer.tool';
import { updateDesignDocInChangeTool } from './tools/update-design-doc-in-change.tool';
import { updateDocumentInChangeTool } from './tools/update-document-in-change.tool';
import { viewTools } from './tools/view-tools.tool';

export interface McpServerDeps {
  version: string;
  noesis: NoesisDir;
  sessionFiles: SessionFiles;
  createChange: CreateChangeHandler;
  updateChange: UpdateChangeHandler;
  deleteChange: DeleteChangeHandler;
  listChanges: ListChangesHandler;
  createDocumentInChange: CreateDocumentInChangeHandler;
  updateDocumentInChange: UpdateDocumentInChangeHandler;
  listDocumentsInChange: ListDocumentsInChangeHandler;
  findDocument: FindDocumentHandler;
  createDesignDocInChange: CreateDesignDocInChangeHandler;
  updateDesignDocInChange: UpdateDesignDocInChangeHandler;
  listDesignDocsInChange: ListDesignDocsInChangeHandler;
  findDesignDoc: FindDesignDocHandler;
  findDesignDocDependencies: FindDesignDocDependenciesHandler;
  findDesignBuffer: FindDesignBufferHandler;
  updateDesignBuffer: UpdateDesignBufferHandler;
  scanSystemModel: ScanSystemModelHandler;
  findSystemModel: FindSystemModelHandler;
  findNewestSystemModel: FindNewestSystemModelHandler;
  findNewestDependencies: FindNewestDependenciesHandler;
  useViewTool: UseViewToolHandler;
  page?: AttachedPage | null;
}

export interface AttachedPage {
  replies: PageReplies;
  transcript: AgentTranscript;
}

export function createMcpServer(deps: McpServerDeps): McpServer {
  const server = new McpServer(
    { name: 'noesis', title: 'Noesis', version: deps.version },
    {
      capabilities: {
        tools: { listChanged: false },
        ...(deps.page ? { experimental: { 'claude/channel': {} } } : {}),
      },
      instructions: instructions(deps),
    },
  );
  const watched = deps.page
    ? watchedBy(deps.page.transcript, new Set([REPLY_TO_NOESIS_PAGE]))
    : (registration: ToolRegistration) => registration;
  for (const register of tools(deps)) watched(register)(server);
  return server;
}

function tools(deps: McpServerDeps): ToolRegistration[] {
  return [
    createChangeTool(deps.createChange, deps.sessionFiles),
    updateChangeTool(deps.updateChange, deps.sessionFiles),
    deleteChangeTool(deps.deleteChange),
    listChangesTool(deps.listChanges),
    createDocumentInChangeTool(deps.createDocumentInChange, deps.sessionFiles),
    updateDocumentInChangeTool(deps.updateDocumentInChange, deps.sessionFiles),
    listDocumentsInChangeTool(deps.listDocumentsInChange),
    getDocumentInChangeTool(deps.findDocument),
    createDesignDocInChangeTool(
      deps.createDesignDocInChange,
      deps.sessionFiles,
    ),
    updateDesignDocInChangeTool(
      deps.updateDesignDocInChange,
      deps.sessionFiles,
    ),
    listDesignDocsInChangeTool(deps.listDesignDocsInChange),
    getDesignDocInChangeTool(deps.findDesignDoc, deps.sessionFiles),
    getDesignDocDependenciesInChangeTool(deps.findDesignDocDependencies),
    getDesignBufferTool(deps.findDesignBuffer, deps.sessionFiles),
    updateDesignBufferTool(deps.updateDesignBuffer, deps.sessionFiles),
    scanSystemModelTool(deps.scanSystemModel),
    getSystemModelTool(deps.findSystemModel, deps.sessionFiles),
    getNewestSystemModelTool(deps.findNewestSystemModel, deps.sessionFiles),
    getNewestDependenciesTool(deps.findNewestDependencies),
    ...viewTools(deps.useViewTool),
    ...(deps.page ? [replyToNoesisPageTool(deps.page.replies)] : []),
  ];
}

function instructions({ noesis, sessionFiles }: McpServerDeps): string {
  return [
    `Noesis keeps this repository's knowledge graph as files under ${noesis.path}/. Work is organised into changes: a change collects the documents that inform it and the design documents that describe what it does to the model. Read and change the graph through these tools only: never open, list or edit the files under ${noesis.path}/graph/ yourself.`,
    `Tools take paths, never content: write a working file under ${sessionFiles.sessionsRoot}/ yourself — no tool call needed — and pass its path. Each tool's \`path\` parameter names the directory to write into.`,
  ].join('\n\n');
}
