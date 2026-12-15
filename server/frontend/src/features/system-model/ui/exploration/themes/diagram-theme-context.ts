import { createContext, useContext } from 'react';
import type { DiagramTheme } from './diagram-theme.ts';
import { DEFAULT_THEME } from './themes.ts';

export const DiagramThemeContext = createContext<DiagramTheme>(DEFAULT_THEME);

export function useThemedSurface(part: string, className?: string) {
  const theme = useContext(DiagramThemeContext);
  return {
    className:
      [className, theme.className].filter(Boolean).join(' ') || undefined,
    'data-diagram-theme': theme.id,
    'data-part': part,
  };
}
