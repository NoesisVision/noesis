import type {
  ElementSection,
  RelationKind,
} from '../../system-model-exploration.ts';
import { KindList } from './kind-list.tsx';
import { RelationList } from './relation-list.tsx';

export function VisibilityPanel({
  relations,
  onRelations,
  sections,
  veiled,
  onVeil,
}: {
  relations: ReadonlySet<RelationKind>;
  onRelations: (relations: ReadonlySet<RelationKind>) => void;
  sections: ElementSection[];
  veiled: ReadonlySet<string>;
  onVeil: (veiled: ReadonlySet<string>) => void;
}) {
  return (
    <>
      <RelationList shown={relations} onShow={onRelations} />
      <KindList sections={sections} hidden={veiled} onHide={onVeil} />
    </>
  );
}
