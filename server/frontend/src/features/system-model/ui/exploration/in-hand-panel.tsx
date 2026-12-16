import {
  ChangeMarksContext,
  DesignDocumentContext,
  ElementPanel,
  type OutlineChange,
} from '#/features/design-docs/element-reader.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

export interface ExploredDesign {
  document: DesignDocumentInput;
  changes: ReadonlyMap<string, OutlineChange>;
  designed: ReadonlySet<string>;
}

export function InHandPanel({
  id,
  model,
  design,
  ...panel
}: {
  id: string;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  eyebrow: string;
  title: string;
  onSelectElement: (id: string) => void;
  onMinimize: () => void;
}) {
  const fromDesign = design?.designed.has(id) === true;
  const document = fromDesign ? design.document : model;
  return (
    <ChangeMarksContext.Provider value={fromDesign}>
      <DesignDocumentContext.Provider value={document}>
        <ElementPanel
          id={id}
          document={document}
          marked={fromDesign}
          {...panel}
        />
      </DesignDocumentContext.Provider>
    </ChangeMarksContext.Provider>
  );
}
