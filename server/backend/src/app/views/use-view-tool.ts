import type { ChangesReader } from '#backend/app/changes/changes.repository';
import type { Clock } from '#backend/app/clock';
import type { AppliedDesign } from '#backend/app/design-docs/apply-design-doc';
import type { DesignDocsReader } from '#backend/app/design-docs/design-docs.repository';
import { designOverNewestScan } from '#backend/app/design-docs/design-over-newest-scan';
import type { Handler } from '#backend/app/handler';
import type { KnownSystemModels } from '#backend/app/problems-and-decisions/known-system-models';
import type { SystemModel } from '#backend/app/system-model/system-model';
import { slicesOf } from './model-slices';
import {
  type ViewAct,
  ViewDesk,
  type ViewToolAnswer,
  type ViewToolName,
} from './view-desk';
import type { Views, ViewsShelf } from './views';
import type { ViewsRepository } from './views.repository';

interface UseViewTool {
  shelf: ViewsShelf;
  tool: ViewToolName;
  input: unknown;
}

export type UseViewToolHandler = Handler<UseViewTool, ViewToolAnswer>;

const NO_MODEL =
  'There is no system model yet, so there is nothing to make views of. Tell the user to scan the code first.';

export interface ViewModels {
  systemModels: KnownSystemModels;
  designDocs: DesignDocsReader;
  changes: ChangesReader;
}

export function useViewToolHandler(
  models: ViewModels,
  views: ViewsRepository,
  clock: Clock,
): UseViewToolHandler {
  return {
    async handle({ shelf, tool, input }) {
      const seen = await modelOf(models, shelf);
      if (seen === null) return { text: NO_MODEL, refused: true };
      const { model, design } = seen;
      const kept = await views.get(shelf);
      const desk = new ViewDesk(model, slicesOf(model, kept), design);
      const answer = desk.run(tool, input);
      const acts = desk.takeActs();
      if (acts.length > 0)
        await views.save(shelf, withActs(kept, acts, clock.now()));
      return answer;
    },
  };
}

async function modelOf(
  { systemModels, designDocs, changes }: ViewModels,
  shelf: ViewsShelf,
): Promise<{ model: SystemModel; design: AppliedDesign['changes'] } | null> {
  if (shelf === 'system-model') {
    const model = await systemModels.findNewest();
    return model === null ? null : { model, design: {} };
  }
  const { applied } = await designOverNewestScan(
    designDocs,
    changes,
    systemModels,
    shelf.changeId,
    shelf.docId,
  );
  return { model: applied.model, design: applied.changes };
}

function withActs(kept: Views, acts: readonly ViewAct[], at: string): Views {
  return acts.reduce<Views>((views, act) => withAct(views, act, at), kept);
}

function withAct(views: Views, act: ViewAct, at: string): Views {
  switch (act.do) {
    case 'create':
      return {
        ...views,
        views: [
          ...views.views,
          {
            id: act.view,
            name: act.name,
            by: 'agent',
            holds: act.elements,
            places: {},
          },
        ],
        opened: { view: act.view, at },
      };
    case 'add':
    case 'remove': {
      const going = new Set(act.elements);
      return {
        ...views,
        views: views.views.map((view) =>
          view.id !== act.view
            ? view
            : {
                ...view,
                holds:
                  act.do === 'add'
                    ? [...new Set([...view.holds, ...act.elements])]
                    : view.holds.filter((id) => !going.has(id)),
              },
        ),
        opened: { view: act.view, at },
      };
    }
    case 'rename':
      return views.views.some(({ id }) => id === act.view)
        ? {
            ...views,
            views: views.views.map((view) =>
              view.id === act.view ? { ...view, name: act.name } : view,
            ),
          }
        : { ...views, names: { ...views.names, [act.view]: act.name } };
    case 'delete':
      return {
        ...views,
        views: views.views.filter(({ id }) => id !== act.view),
      };
    case 'open':
      return { ...views, opened: { view: act.view, at } };
  }
}
