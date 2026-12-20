import { useQuery } from '@tanstack/react-query';
import { AgentToggle } from '#/features/system-model/system-model-explorer.ts';
import { LoadingPanel } from '#/shared/ui/loading-panel.tsx';
import type { DescriptionTarget } from '../design-doc-description.ts';
import { designDocById } from '../design-docs.api.ts';
import type { DesignDocViewName } from '../design-docs.model.ts';
import { DesignDocOverview } from './design-doc-overview.tsx';
import { DesignDocSurface } from './design-doc-surface.tsx';
import { DesignDocWorkbench } from './design-doc-workbench.tsx';
import { DesignDocExploration } from './exploration/design-doc-exploration.tsx';
import { RequirementsView } from './requirements/requirements-view.tsx';
import { UnitEditor } from './unit-editor/unit-editor.tsx';
import type { ViewPlace } from './view-place.ts';
import { ViewSwitch } from './view-switch.tsx';

export interface DesignDocDetailProps {
  changeId: string;
  id: string;
  view: DesignDocViewName;
  onView: (view: DesignDocViewName) => void;
  onOpen: (target: DescriptionTarget) => void;
  model: ViewPlace;
  requirements: ViewPlace;
}

export function DesignDocDetail({
  changeId,
  id,
  view,
  onView,
  onOpen,
  model,
  requirements,
}: DesignDocDetailProps) {
  const document = useQuery(designDocById(changeId, id));
  if (!document.isSuccess)
    return <LoadingPanel label="Loading design document…" />;
  return (
    <DesignDocSurface
      document={document.data.document}
      switcher={
        <>
          <ViewSwitch view={view} onView={onView} />
          {view === 'exploration' && <AgentToggle />}
        </>
      }
      centred={view === 'overview'}
    >
      <UnitEditor
        changeId={changeId}
        docId={id}
        document={document.data.document}
        onMoved={(moved) => model.onSelect(moved, 'detail')}
      >
        {view === 'overview' ? (
          <DesignDocOverview key={id} detail={document.data} onOpen={onOpen} />
        ) : view === 'requirements' ? (
          <RequirementsView
            key={id}
            changeId={changeId}
            detail={document.data}
            {...requirements}
          />
        ) : view === 'exploration' ? (
          <DesignDocExploration
            key={id}
            changeId={changeId}
            detail={document.data}
          />
        ) : (
          <DesignDocWorkbench key={id} detail={document.data} {...model} />
        )}
      </UnitEditor>
    </DesignDocSurface>
  );
}
