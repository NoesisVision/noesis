import type { OutlineChange } from './model-outline.ts';

export const CHANGE_COLOUR: Record<OutlineChange, string | null> = {
  added: 'green',
  modified: 'amber',
  removed: 'red',
  unchanged: null,
};
