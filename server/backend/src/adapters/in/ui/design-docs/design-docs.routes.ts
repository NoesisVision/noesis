import { Hono } from 'hono';
import {
  FindDesignDoc,
  type FindDesignDocHandler,
} from '#backend/app/design-docs/find-design-doc';
import {
  FindDesignDocDependencies,
  type FindDesignDocDependenciesHandler,
} from '#backend/app/design-docs/find-design-doc-dependencies';
import {
  FindDesignDocOverlay,
  type FindDesignDocOverlayHandler,
} from '#backend/app/design-docs/find-design-doc-overlay';
import {
  ListDesignDocsInChange,
  type ListDesignDocsInChangeHandler,
} from '#backend/app/design-docs/list-design-docs-in-change';
import {
  UpdateDesignDocInChange,
  type UpdateDesignDocInChangeHandler,
} from '#backend/app/design-docs/update-design-doc-in-change';
import { jsonBody, workingFileLimit } from '../json-body';
import { routeParams } from '../route-params';

export interface DesignDocsDeps {
  listDesignDocsInChange: ListDesignDocsInChangeHandler;
  findDesignDoc: FindDesignDocHandler;
  findDesignDocOverlay: FindDesignDocOverlayHandler;
  findDesignDocDependencies: FindDesignDocDependenciesHandler;
  updateDesignDocInChange: UpdateDesignDocInChangeHandler;
}

/**
 * Mounted at `/ui/changes/:change/design-docs`. The agent creates design
 * documents through the MCP tools; the page revises one, as a human, so it
 * may write fields in its own name. It reads a design applied to the newest
 * scan, and what the design does to the dependencies, as the backend works
 * them out: the page draws them and repeats no rule.
 */
export function createDesignDocsApp(deps: DesignDocsDeps) {
  const {
    listDesignDocsInChange,
    findDesignDoc,
    findDesignDocOverlay,
    findDesignDocDependencies,
    updateDesignDocInChange,
  } = deps;

  // Keep the chain unbroken so Hono can infer the route types for the RPC client.
  return new Hono()
    .get('/', routeParams(ListDesignDocsInChange.shape), async (c) => {
      return c.json({
        designDocs: await listDesignDocsInChange.handle(c.req.valid('param')),
      });
    })

    .get('/:id', routeParams(FindDesignDoc.shape), async (c) => {
      return c.json({
        document: await findDesignDoc.handle(c.req.valid('param')),
      });
    })

    .get('/:id/overlay', routeParams(FindDesignDocOverlay.shape), async (c) => {
      return c.json({
        overlay: await findDesignDocOverlay.handle(c.req.valid('param')),
      });
    })

    .get(
      '/:id/dependencies',
      routeParams(FindDesignDocDependencies.shape),
      async (c) => {
        return c.json({
          dependencies: await findDesignDocDependencies.handle(
            c.req.valid('param'),
          ),
        });
      },
    )

    .put(
      '/:id',
      workingFileLimit,
      routeParams(
        UpdateDesignDocInChange.pick({ change: true, id: true }).shape,
      ),
      jsonBody(UpdateDesignDocInChange.shape.designDoc),
      async (c) => {
        const designDoc = await updateDesignDocInChange.handle({
          ...c.req.valid('param'),
          designDoc: c.req.valid('json'),
          writer: 'human',
        });
        return c.json({ designDoc });
      },
    );
}
