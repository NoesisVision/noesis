import type { DiagramTheme } from '../diagram-theme.ts';
import classes from './flat.module.css';

export const flat = {
  id: '2d',
  label: 'Flat (2D)',
  className: classes.theme,
} as const satisfies DiagramTheme;
