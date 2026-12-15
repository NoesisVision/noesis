import { createContext, useContext } from 'react';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

export const DesignDocumentContext = createContext<DesignDocumentInput | null>(
  null,
);

export const useDesignDocument = () => useContext(DesignDocumentContext);
