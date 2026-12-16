export interface EntryMark {
  'data-entry': string;
  'aria-current'?: 'location';
}

export const entryMark = (path: string, selected: boolean): EntryMark => ({
  'data-entry': path,
  ...(selected ? { 'aria-current': 'location' as const } : {}),
});
