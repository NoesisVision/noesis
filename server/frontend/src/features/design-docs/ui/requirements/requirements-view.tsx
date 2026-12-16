import { useCallback, useMemo, useRef } from 'react';
import { expandablePaths } from '#/features/design-docs/ui/model-tree/outline-expansion.ts';
import { expansionMemory } from '#/features/design-docs/ui/model-tree/outline-memory.ts';
import { NO_KINDS } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { useFollowingTree } from '#/features/design-docs/ui/model-tree/use-following-tree.ts';
import {
  NO_REQUIREMENTS,
  requirementsOf,
  requirementsTreeOf,
} from '../../design-doc-requirements.ts';
import type { DesignDocDetail } from '../../design-docs.api.ts';
import { Columns } from '../columns.tsx';
import { OutlineSearchBox } from '../outline-search-box.tsx';
import { Outline } from '../outline.tsx';
import type { ViewPlace } from '../view-place.ts';
import { RequirementsDocument } from './requirements-document.tsx';
import { useScrollSpy } from './scroll-spy.ts';

export function RequirementsView({
  changeId,
  detail,
  selected: addressed,
  query,
  onSelect,
  onQuery,
}: {
  changeId: string;
  detail: DesignDocDetail;
} & ViewPlace) {
  const doc = detail.document;
  const requirements = useMemo(
    () => requirementsOf(doc, detail.outline),
    [doc, detail.outline],
  );
  const nodes = useMemo(
    () => requirementsTreeOf(requirements, doc),
    [requirements, doc],
  );
  const memory = useMemo(
    () => expansionMemory(`noesis.designDocs.${doc.id}.requirements.expanded`),
    [doc.id],
  );
  const page = useRef<HTMLDivElement>(null);
  const revealInPage = useCallback(
    (path: string) => revealEntry(page.current, path),
    [],
  );
  const { controller, outlineRef } = useFollowingTree(
    nodes,
    {
      selected: addressed,
      onSelect,
      query,
      onQuery,
      memory,
      excludeKinds: NO_KINDS,
      opensOn: expandablePaths,
    },
    { onArrive: revealInPage, followsOpening: false },
  );
  const at = controller.selected;
  useScrollSpy(page, outlineRef);

  return (
    <Columns
      search={<OutlineSearchBox controller={controller} counts="rows" />}
      outline={
        <Outline
          controller={controller}
          label="Requirements outline"
          empty={NO_REQUIREMENTS}
        />
      }
      outlineRef={outlineRef}
      detail={
        <RequirementsDocument
          ref={page}
          changeId={changeId}
          document={doc}
          requirements={requirements}
          selected={at}
        />
      }
    />
  );
}

function revealEntry(within: HTMLElement | null, path: string): void {
  setTimeout(() => {
    for (const entry of within?.querySelectorAll<HTMLElement>('[data-entry]') ??
      []) {
      if (entry.dataset.entry !== path) continue;
      entry.scrollIntoView({ block: 'start' });
      return;
    }
  }, 0);
}
