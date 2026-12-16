import type { DiagramTheme } from '../diagram-theme.ts';
import classes from './flat.module.css';

/*
 * The diagram in the app's own colours: close up as it is drawn with no
 * theme, and from further off (below half size) in soft layers.
 */
export const flat = {
  id: '2d',
  label: 'Flat (2D)',
  className: classes.theme,
} as const satisfies DiagramTheme;
