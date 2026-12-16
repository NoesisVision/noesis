import { createContext, useContext } from 'react';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type {
  DesignDocEdit,
  InlineFields,
  UnitRef,
  UnitTarget,
} from '../../design-doc-edit.ts';

export interface UnitEditing {
  document: DesignDocumentInput;
  write: (target: UnitTarget) => void;
  remove: (ref: UnitRef) => void;
  move: (ref: UnitRef, to?: string | null) => void;
  saveFields: (ref: UnitRef, fields: InlineFields) => Promise<string | null>;
  apply: (edit: DesignDocEdit) => Promise<string | null>;
}

export const UnitEditingContext = createContext<UnitEditing | null>(null);

export const useUnitEditing = () => useContext(UnitEditingContext);
