import { cyberarch } from './cyberarch/index.ts';
import type { DiagramTheme } from './diagram-theme.ts';
import { flat } from './flat/index.ts';
import { isometric } from './isometric/index.ts';

export const THEMES = [
  flat,
  isometric,
  cyberarch,
] as const satisfies readonly DiagramTheme[];

export type DiagramThemeId = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME = THEMES[0];
