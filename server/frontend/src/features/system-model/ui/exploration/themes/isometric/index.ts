import type { DiagramTheme } from '../diagram-theme.ts';
import classes from './isometric.module.css';

export const isometric = {
  id: '3d',
  label: 'Isometric (3D)',
  className: classes.theme,
} as const satisfies DiagramTheme;
