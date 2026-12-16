import {
  DesignDocument,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc.ts';
import example from './qdoc-create-a-qdoc.design-doc.json';

export const qdocArchitectureFixture: DesignDocumentInput =
  DesignDocument.parse(example);
