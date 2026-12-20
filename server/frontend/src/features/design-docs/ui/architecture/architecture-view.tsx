import { useCallback, useMemo, useState } from 'react';
import { expansionMemory } from '#/features/design-docs/ui/model-tree/outline-memory.ts';
import {
  NO_KINDS,
  outlineTree,
} from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { useFollowingTree } from '#/features/design-docs/ui/model-tree/use-following-tree.ts';
import { byIdOf } from '#/shared/collections.ts';
import {
  DetailsDock,
  useDetailsFold,
} from '#/shared/ui/diagram-canvas/details-dock.tsx';
import {
  architectureTreeOf,
  defaultArchitectureExpansion,
} from '../../architecture-tree.ts';
import {
  buildingBlockTypesOf,
  withoutTypes,
} from '../../building-block-types.ts';
import { architectureOf } from '../../design-doc-architecture.ts';
import type { DesignDocDetail } from '../../design-docs.api.ts';
import { Columns } from '../columns.tsx';
import { DesignDocumentContext } from '../element-details/design-document-context.ts';
import { OutlineSearchBox } from '../outline-search-box.tsx';
import { Outline } from '../outline.tsx';
import type { ViewPlace } from '../view-place.ts';
import {
  ArchitectureDetails,
  type ArchitectureDetailsProps,
  subjectTitleOf,
} from './architecture-details.tsx';
import { ArchitectureDiagram } from './architecture-diagram.tsx';
import {
  type ArchitectureSubject,
  elementSelection,
  focusOf,
  rowOf,
  subjectOf,
} from './architecture-selection.ts';
import { layoutOctagon } from './layout-octagon.ts';
import { useModulePick } from './module-pick.tsx';

export function ArchitectureView({
  detail,
  selected: addressed,
  query,
  onSelect,
  onQuery,
}: {
  detail: DesignDocDetail;
} & ViewPlace) {
  const doc = detail.document;
  const outline = useMemo(() => architectureOf(doc), [doc]);
  const nodes = useMemo(
    () =>
      architectureTreeOf(
        outline,
        new Set(doc.needs?.added?.map(({ id }) => id)),
      ),
    [outline, doc],
  );
  const types = useMemo(
    () => buildingBlockTypesOf(outline.hexagons),
    [outline],
  );
  const hiddenMemory = useMemo(
    () =>
      expansionMemory(`noesis.designDocs.${doc.id}.architecture.hiddenTypes`),
    [doc.id],
  );
  const [hiddenTypes, setHiddenTypes] = useState<ReadonlySet<string>>(
    () => hiddenMemory.recall() ?? new Set(),
  );
  const hideTypes = useCallback(
    (hidden: ReadonlySet<string>) => {
      setHiddenTypes(hidden);
      hiddenMemory.remember(hidden);
    },
    [hiddenMemory],
  );
  const modelTree = useMemo(() => outlineTree(detail.outline), [detail]);
  const memory = useMemo(
    () => expansionMemory(`noesis.designDocs.${doc.id}.architecture.expanded`),
    [doc.id],
  );

  const { controller, outlineRef } = useFollowingTree(nodes, {
    selected: addressed,
    onSelect,
    query,
    onQuery,
    memory,
    excludeKinds: NO_KINDS,
    opensAtTop: false,
    opensOn: () => defaultArchitectureExpansion(outline),
  });

  const { tree, select } = controller;
  const selectElement = useCallback(
    (id: string) => {
      const row = rowOf(tree, id);
      if (row === null) onSelect(elementSelection(id), 'detail');
      else select(row.path, 'detail');
    },
    [tree, select, onSelect],
  );
  const subject = useMemo(
    () => subjectOf(addressed, tree, outline),
    [addressed, tree, outline],
  );
  const { shown, pick } = useModulePick(
    outline.hexagons,
    useMemo(() => followedBy(subject), [subject]),
  );
  const drawn = useMemo(
    () => layoutOctagon(withoutTypes(shown, hiddenTypes)),
    [shown, hiddenTypes],
  );
  const cards = useMemo(() => byIdOf(drawn.nodes), [drawn]);
  const focus = useMemo(() => focusOf(subject, drawn.nodes), [subject, drawn]);
  const { folded, fold, unfold } = useDetailsFold(
    subject === null ? null : addressed,
  );
  const [centred, setCentred] = useState<{ id: string } | null>(null);
  const selectFromDetails = useCallback(
    (id: string) => {
      selectElement(id);
      setCentred({ id });
    },
    [selectElement],
  );
  const details: ArchitectureDetailsProps | null =
    subject === null
      ? null
      : {
          subject,
          outline,
          document: doc,
          modelTree,
          cards,
          onSelectElement: selectFromDetails,
          onMinimize: fold,
          glance: true,
        };
  return (
    <DesignDocumentContext.Provider value={doc}>
      <Columns
        search={<OutlineSearchBox controller={controller} counts="rows" />}
        outline={
          <Outline controller={controller} label="Architecture outline" />
        }
        outlineRef={outlineRef}
        detail={
          <ArchitectureDiagram
            outline={outline}
            layout={drawn}
            focus={focus}
            onSelectElement={selectElement}
            centred={centred}
            onClear={
              subject === null ? undefined : () => onSelect('', 'detail')
            }
            selection={
              details === null ? null : (
                <DetailsDock
                  folded={folded}
                  onUnfold={unfold}
                  subject={subjectTitleOf(details)}
                >
                  <ArchitectureDetails {...details} />
                </DetailsDock>
              )
            }
            types={types}
            hiddenTypes={hiddenTypes}
            onHideTypes={hideTypes}
            modules={pick}
            headingOrder={2}
          />
        }
        detailFills
      />
    </DesignDocumentContext.Provider>
  );
}

const NONE: readonly string[] = [];

function followedBy(subject: ArchitectureSubject | null): readonly string[] {
  if (subject === null) return NONE;
  switch (subject.kind) {
    case 'element':
      return [subject.id];
    case 'check':
      return subject.check.elementIds;
    case 'need':
      return subject.need.ports;
    case 'group':
      return NONE;
  }
}
