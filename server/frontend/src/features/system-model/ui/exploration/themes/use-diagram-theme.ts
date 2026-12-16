import { useLocalStorage } from '#/shared/design-system/hooks.ts';
import type { DiagramTheme } from './diagram-theme.ts';
import { DEFAULT_THEME, type DiagramThemeId, THEMES } from './themes.ts';

const KEY = 'noesis.systemModel.exploration.theme';

export function useDiagramThemeChoice() {
  return useLocalStorage<DiagramThemeId>({
    key: KEY,
    defaultValue: DEFAULT_THEME.id,
    getInitialValueInEffect: false,
    deserialize: (stored) =>
      THEMES.find((theme) => stored === JSON.stringify(theme.id))?.id ??
      DEFAULT_THEME.id,
  });
}

export function useDiagramTheme(): DiagramTheme {
  const [id] = useDiagramThemeChoice();
  return THEMES.find((each) => each.id === id) ?? DEFAULT_THEME;
}
