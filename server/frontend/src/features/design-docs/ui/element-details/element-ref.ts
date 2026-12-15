import type { PartOwner } from '../../design-doc-edit.ts';

export type OwnerRef = {
  collection: 'modules' | 'buildingBlocks' | 'behaviors' | 'manualProcesses';
  id: string;
};

export type ElementRef =
  | {
      collection:
        | 'modules'
        | 'buildingBlocks'
        | 'behaviors'
        | 'actors'
        | 'manualProcesses';
      id: string;
    }
  | {
      owner: OwnerRef;
      part: 'properties' | 'rules' | 'scenarios';
      name: string;
      rule?: string;
    };

const KIND_OF = {
  modules: 'module',
  buildingBlocks: 'building_block',
  behaviors: 'behavior',
} as const;

export const partOwnerOf = (element: ElementRef): PartOwner | null =>
  'collection' in element &&
  element.collection !== 'actors' &&
  element.collection !== 'manualProcesses'
    ? { kind: KIND_OF[element.collection], id: element.id }
    : null;
