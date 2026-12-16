import {
  ChangeMarksContext,
  DesignDocumentContext,
  ElementPanel,
  type OutlineChange,
} from '#/features/design-docs/element-reader.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

/** A design document drawn among the model it changes. */
export interface ExploredDesign {
  /** The design, read among the model: what it leaves unsaid of an element it names, carried unmarked. */
  document: DesignDocumentInput;
  /** What it does to each element it names. */
  changes: ReadonlyMap<string, OutlineChange>;
  /** The elements it speaks of, read from it rather than from the model. */
  designed: ReadonlySet<string>;
}

/**
 * The element in hand, read where it is written: from the design, with what
 * it does to it, when the design speaks of it; else from the model as it
 * stands, nothing on it marked.
 */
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
