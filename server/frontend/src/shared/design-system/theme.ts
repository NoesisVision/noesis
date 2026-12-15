import {
  ActionIcon,
  alpha,
  Button,
  Card,
  Checkbox,
  CheckboxIndicator,
  CloseButton,
  Combobox,
  createTheme,
  type CSSVariablesResolver,
  localStorageColorSchemeManager,
  Menu,
  Modal,
  Popover,
  Radio,
  SegmentedControl,
  Splitter,
  Switch,
} from '@mantine/core';
import classes from './theme.module.css';

export const theme = createTheme({
  primaryColor: 'brand',
  cursorType: 'pointer',
  primaryShade: { light: 7, dark: 6 },
  colors: {
    brand: [
      '#eff6ff',
      '#dbeafe',
      '#bfdbfe',
      '#93c5fd',
      '#60a5fa',
      '#3b82f6',
      '#2563eb',
      '#1d4ed8',
      '#1e40af',
      '#1e3a8a',
    ],
    amber: [
      '#fffbeb',
      '#fef3c7',
      '#fde68a',
      '#fcd34d',
      '#fbbf24',
      '#f59e0b',
      '#d97706',
      '#b45309',
      '#92400e',
      '#78350f',
    ],
    stone: [
      '#fafaf9',
      '#f5f5f4',
      '#e7e5e4',
      '#d6d3d1',
      '#a8a29e',
      '#78716c',
      '#57534e',
      '#44403c',
      '#292524',
      '#1c1917',
    ],
  },
  fontFamily:
    "'Raleway Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  headings: { fontWeight: '600' },
  defaultRadius: 'sm',
  components: {
    Button: Button.extend({ defaultProps: { radius: 'md' } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'md' } }),
    CloseButton: CloseButton.extend({ defaultProps: { radius: 'md' } }),
    Modal: Modal.extend({
      styles: { inner: { left: 0 } },
    }),
    SegmentedControl: SegmentedControl.extend({
      classNames: {
        root: classes.segmentedRoot,
        indicator: classes.segmentedIndicator,
        label: classes.segmentedLabel,
      },
    }),
    Card: Card.extend({ classNames: { root: classes.card } }),
    Menu: Menu.extend({
      defaultProps: { radius: 18 },
      classNames: { dropdown: classes.dropdown, item: classes.dropdownRow },
    }),
    Combobox: Combobox.extend({
      defaultProps: { radius: 18 },
      classNames: { dropdown: classes.dropdown, option: classes.dropdownRow },
    }),
    Popover: Popover.extend({ defaultProps: { radius: 18 } }),
    Checkbox: Checkbox.extend({ classNames: { input: classes.choiceInput } }),
    CheckboxIndicator: CheckboxIndicator.extend({
      classNames: { indicator: classes.choiceInput },
    }),
    Radio: Radio.extend({ classNames: { radio: classes.choiceInput } }),
    Switch: Switch.extend({
      classNames: { input: classes.switchInput, track: classes.switchTrack },
    }),
    Splitter: Splitter.extend({
      defaultProps: { lineSize: 18 },
      classNames: {
        handle: classes.splitterHandle,
        thumb: classes.splitterThumb,
      },
    }),
  },
});

export const DIAGRAM_SHAPE = {
  cardRadius: 12,
  pillRadius: 28,
  frameRadius: 16,
  bevel: 12,
  ringOut: 4,
} as const;

const DIAGRAM_ACCENT_DARK = 'var(--mantine-color-brand-light-color)';

export const cssVariablesResolver: CSSVariablesResolver = (current) => {
  const { gray, dark, brand, red, yellow, stone } = current.colors;
  const edges = relationEdgeTokens(current);
  return {
    variables: {
      '--noesis-focus-ring': '2px solid var(--mantine-color-brand-filled)',
      '--noesis-diagram-dimmed': '0.3',
      '--noesis-diagram-edge-dimmed': '0.2',
      '--noesis-diagram-change-added': 'var(--mantine-color-green-filled)',
      '--noesis-diagram-change-removed': 'var(--mantine-color-red-filled)',
      '--noesis-diagram-change-fill': '14%',
      '--noesis-diagram-change-edge': '45%',
      '--noesis-diagram-change-module-fill': '3%',
      '--noesis-diagram-slot-word': 'var(--mantine-color-text)',
      '--noesis-diagram-card-radius': `${DIAGRAM_SHAPE.cardRadius}px`,
      '--noesis-diagram-pill-radius': `${DIAGRAM_SHAPE.pillRadius}px`,
      '--noesis-diagram-frame-radius': `${DIAGRAM_SHAPE.frameRadius}px`,
      '--noesis-diagram-bevel': `${DIAGRAM_SHAPE.bevel}px`,
      '--noesis-diagram-card-shadow': '0 1px 3px rgba(16, 24, 40, 0.06)',
      '--noesis-diagram-card-shadow-raised':
        '0 4px 12px rgba(16, 24, 40, 0.08), 0 1px 3px rgba(16, 24, 40, 0.06)',
      ...edges.variables,
    },
    light: {
      '--noesis-secondary-text': gray[7],
      '--noesis-architecture-edge': gray[6],
      '--noesis-diagram-canvas': gray[1],
      '--noesis-diagram-dots': gray[4],
      '--noesis-diagram-toolbar': gray[0],
      '--noesis-diagram-divider': gray[3],
      '--noesis-diagram-note': yellow[0],
      '--noesis-diagram-frame-title-hover': alpha(current.white, 0.9),
      '--noesis-diagram-ring-label': brand[8],
      '--noesis-diagram-card': current.white,
      '--noesis-diagram-change-added-ink': 'var(--mantine-color-green-9)',
      '--noesis-diagram-change-modified': 'var(--mantine-color-amber-5)',
      '--noesis-diagram-change-modified-ink': 'var(--mantine-color-amber-7)',
      '--noesis-diagram-change-removed-ink': 'var(--mantine-color-red-8)',
      '--noesis-diagram-card-border': gray[3],
      '--noesis-diagram-card-border-hover': gray[4],
      '--noesis-diagram-module': alpha(stone[2], 0.3),
      '--noesis-diagram-module-border': stone[3],
      '--noesis-diagram-module-border-far': stone[5],
      '--noesis-diagram-block': current.white,
      '--noesis-diagram-block-border': gray[4],
      '--noesis-diagram-slot-line': gray[4],
      '--noesis-diagram-external': current.white,
      '--noesis-diagram-selection': brand[5],
      '--noesis-diagram-selection-ring': brand[1],
      '--noesis-diagram-related': brand[3],
      '--noesis-diagram-highlight': brand[6],
      ...edges.light,
      '--noesis-diagram-bundle': gray[5],
      '--noesis-diagram-bundle-port': gray[6],
      '--noesis-diagram-edge-label': current.white,
      '--noesis-diagram-edge-label-border': gray[3],
      '--noesis-diagram-edge-highlight-label': brand[0],
      '--noesis-diagram-edge-highlight-label-border': brand[3],
      '--noesis-diagram-edge-highlight-word': brand[7],
      '--noesis-diagram-folded': alpha(gray[4], 0.35),
      '--noesis-diagram-folded-shown': alpha(gray[4], 0.05),
      '--noesis-diagram-folded-border': gray[5],
      '--noesis-diagram-lane': alpha(brand[5], 0.08),
      '--noesis-requirement-quote': gray[0],
      '--noesis-requirement-gap': red[8],
      '--noesis-rail-background': gray[1],
      '--noesis-rail-border': gray[2],
      '--noesis-rail-surface': current.white,
      '--noesis-brand-mark': '#2b2d3c',
      '--mantine-color-amber-light-color': 'var(--mantine-color-amber-7)',
    },
    dark: {
      ...softLightVariant(current),
      '--noesis-secondary-text': dark[1],
      '--noesis-architecture-edge': dark[2],
      '--noesis-diagram-canvas': dark[7],
      '--noesis-diagram-dots': dark[4],
      '--noesis-diagram-toolbar': dark[6],
      '--noesis-diagram-divider': dark[4],
      '--noesis-diagram-note': dark[6],
      '--noesis-diagram-frame-title-hover': dark[5],
      '--noesis-diagram-ring-label': dark[1],
      '--noesis-diagram-card': dark[6],
      '--noesis-diagram-change-added-ink': 'var(--mantine-color-green-5)',
      '--noesis-diagram-change-modified': 'var(--mantine-color-amber-6)',
      '--noesis-diagram-change-modified-ink': 'var(--mantine-color-amber-5)',
      '--noesis-diagram-change-removed-ink': 'var(--mantine-color-red-5)',
      '--noesis-diagram-card-border': dark[4],
      '--noesis-diagram-card-border-hover': dark[3],
      '--noesis-diagram-module': alpha(dark[9], 0.3),
      '--noesis-diagram-module-border': stone[5],
      '--noesis-diagram-module-border-far': stone[3],
      '--noesis-diagram-block': alpha(dark[9], 0.3),
      '--noesis-diagram-block-border': dark[2],
      '--noesis-diagram-slot-line': dark[3],
      '--noesis-diagram-external': dark[4],
      '--noesis-diagram-selection': DIAGRAM_ACCENT_DARK,
      '--noesis-diagram-selection-ring': `rgb(from ${DIAGRAM_ACCENT_DARK} r g b / 0.25)`,
      '--noesis-diagram-related': `rgb(from ${DIAGRAM_ACCENT_DARK} r g b / 0.7)`,
      '--noesis-diagram-highlight': DIAGRAM_ACCENT_DARK,
      ...edges.dark,
      '--noesis-diagram-bundle': dark[2],
      '--noesis-diagram-bundle-port': dark[1],
      '--noesis-diagram-edge-label': dark[7],
      '--noesis-diagram-edge-label-border': dark[4],
      '--noesis-diagram-edge-highlight-label': dark[6],
      '--noesis-diagram-edge-highlight-label-border': `rgb(from ${DIAGRAM_ACCENT_DARK} r g b / 0.7)`,
      '--noesis-diagram-edge-highlight-word': DIAGRAM_ACCENT_DARK,
      '--noesis-diagram-folded': alpha(dark[3], 0.3),
      '--noesis-diagram-folded-shown': alpha(dark[3], 0.04),
      '--noesis-diagram-folded-border': dark[3],
      '--noesis-diagram-lane': `rgb(from ${DIAGRAM_ACCENT_DARK} r g b / 0.1)`,
      '--noesis-rail-background': dark[8],
      '--noesis-rail-border': dark[5],
      '--noesis-rail-surface': dark[7],
      '--noesis-brand-mark': '#7ee3e8',
      '--noesis-requirement-quote': dark[6],
      '--noesis-requirement-gap': red[4],
    },
  };
};

function relationEdges({
  colors: { brand, gray, violet, teal, orange, green, grape, yellow, pink },
}: MantineThemeOf) {
  return {
    state: {
      line: { light: brand[4], dark: '#5a7aa3' },
      word: { light: brand[9], dark: brand[2] },
      dash: 3,
      gap: 4,
      seconds: 0.7,
    },
    input: {
      line: { light: teal[5], dark: teal[4] },
      word: { light: teal[8], dark: teal[2] },
      dash: 3,
      gap: 4,
      seconds: 0.7,
    },
    output: {
      line: { light: orange[5], dark: orange[4] },
      word: { light: orange[8], dark: orange[2] },
      dash: 3,
      gap: 4,
      seconds: 0.7,
    },
    extends: {
      line: { light: gray[5], dark: gray[5] },
      word: { light: gray[7], dark: gray[4] },
      dash: 8,
      gap: 4,
      seconds: 1,
    },
    invokes: {
      line: { light: violet[6], dark: violet[2] },
      word: { light: violet[6], dark: violet[2] },
      dash: 10,
      gap: 5,
      seconds: 0.35,
    },
    actorInvokes: {
      line: { light: green[6], dark: green[4] },
      word: { light: green[8], dark: green[2] },
      dash: 4,
      gap: 3,
      seconds: 0.7,
    },
    ships: {
      line: { light: grape[5], dark: grape[4] },
      word: { light: grape[8], dark: grape[2] },
      dash: 2,
      gap: 3,
      seconds: 1.2,
    },
    provides: {
      line: { light: grape[5], dark: grape[4] },
      word: { light: grape[8], dark: grape[2] },
      dash: 2,
      gap: 3,
      seconds: 1.2,
    },
    places: {
      line: { light: yellow[7], dark: yellow[5] },
      word: { light: yellow[9], dark: yellow[3] },
      dash: 2,
      gap: 6,
      seconds: 1.5,
    },
    runs: {
      line: { light: grape[5], dark: grape[4] },
      word: { light: grape[8], dark: grape[2] },
      dash: 2,
      gap: 3,
      seconds: 1.2,
    },
    dependsOn: {
      line: { light: pink[5], dark: pink[4] },
      word: { light: pink[8], dark: pink[2] },
      dash: 12,
      gap: 0,
      seconds: 1,
    },
  };
}

function relationEdgeTokens(theme: MantineThemeOf) {
  const tokens = {
    variables: {} as Record<string, string>,
    light: {} as Record<string, string>,
    dark: {} as Record<string, string>,
  };
  for (const [kind, look] of Object.entries(relationEdges(theme))) {
    const name = `--noesis-diagram-edge-${kind}`;
    tokens.light[name] = look.line.light;
    tokens.dark[name] = look.line.dark;
    tokens.light[`${name}-word`] = look.word.light;
    tokens.dark[`${name}-word`] = look.word.dark;
    tokens.variables[`${name}-dash`] = `${look.dash}px`;
    tokens.variables[`${name}-gap`] = `${look.gap}px`;
    tokens.variables[`${name}-time`] = `${look.seconds}s`;
  }
  return tokens;
}

type MantineThemeOf = Parameters<CSSVariablesResolver>[0];

function softLightVariant(theme: MantineThemeOf) {
  return Object.fromEntries(
    Object.entries(theme.colors).flatMap(([name, shades]) => [
      [`--mantine-color-${name}-light`, alpha(shades[4], 0.15)],
      [`--mantine-color-${name}-light-hover`, alpha(shades[4], 0.22)],
      [`--mantine-color-${name}-light-color`, shades[2]],
    ]),
  );
}

const COLOR_SCHEME_KEY = 'noesis.shell.colorScheme';

export const colorSchemeManager = localStorageColorSchemeManager({
  key: COLOR_SCHEME_KEY,
});
