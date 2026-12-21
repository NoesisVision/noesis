import { Hono } from 'hono';
import { type AgentDeps, createAgentApp } from './agent/agent.routes';
import { type ChangesDeps, createChangesApp } from './changes/changes.routes';
import {
  createDesignDocsApp,
  type DesignDocsDeps,
} from './design-docs/design-docs.routes';
import {
  createDocumentsApp,
  type DocumentsDeps,
} from './documents/documents.routes';
import { answerError } from './error-body';
import { createEventsApp, type EventsDeps } from './events/events.routes';
import { createProjectApp, type ProjectDeps } from './project/project.routes';
import {
  createProjectsApp,
  type ProjectsDeps,
} from './projects/projects.routes';
import { createSearchApp, type SearchDeps } from './search/search.routes';
import {
  createSystemModelsApp,
  type SystemModelsDeps,
} from './system-models/system-models.routes';
import { createViewsApp, type ViewsDeps } from './views/views.routes';

export type UiDeps = AgentDeps &
  EventsDeps &
  ProjectsDeps &
  SearchDeps &
  ChangesDeps &
  DesignDocsDeps &
  DocumentsDeps &
  SystemModelsDeps &
  ViewsDeps &
  ProjectDeps;

export function createUiApp(deps: UiDeps) {
  return new Hono()
    .onError(answerError)
    .route('/project', createProjectApp(deps))
    .route('/search', createSearchApp(deps))
    .route('/changes', createChangesApp(deps))
    .route('/changes/:change/design-docs', createDesignDocsApp(deps))
    .route('/changes/:change/documents', createDocumentsApp(deps))
    .route('/system-models', createSystemModelsApp(deps))
    .route('/views', createViewsApp(deps))
    .route('/agent', createAgentApp(deps))
    .route('/events', createEventsApp(deps))
    .route('/projects', createProjectsApp(deps));
}
