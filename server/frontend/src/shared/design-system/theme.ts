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

/** The noesis.vision palette. */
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
    // What a design modifies: an amber deep enough, unlike Mantine's
    // yellow, for its icons and a light badge's word to hold their
    // contrast on its own tint.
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
    // A module on a diagram: a warm grey of no hue of its own, as blue is
    // the selection's alone and green, amber and red are a design's changes.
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
    // Every button and icon button alike: rounded a step more than the
    // default, between the inputs' corners and the 12px dropdown rows.
    Button: Button.extend({ defaultProps: { radius: 'md' } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'md' } }),
    CloseButton: CloseButton.extend({ defaultProps: { radius: 'md' } }),
    Modal: Modal.extend({
      // Mantine fixes a modal's frame with a top and a width but no left
      // edge. In the body that edge is the screen's; portalled into the
      // shell's content while it is full screen, it is where the content's
      // padding ends, so the frame starts in from the left and runs off the
      // right. Pinned to the screen's edge, it sits where it does in the body.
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
    // Every dropdown alike: well rounded, its rows rounded inside it to
    // match, 6px in (18 - 6 = 12).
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
    // Every split the same: a gap of the page with a slim grip in it.
    Splitter: Splitter.extend({
      defaultProps: { lineSize: 18 },
      classNames: {
        handle: classes.splitterHandle,
        thumb: classes.splitterThumb,
      },
    }),
  },
});

/**
 * The diagrams' shapes, the exploration's and the architecture's alike, in
 * pixels: a card's corners and a frame's, rounder as a panel is; how far a
 * value object's corners are cut; and how far out of a card its related
 * ring runs (to the middle of its line). Also the `--noesis-diagram-*`
 * shape tokens below, for the stylesheets; `BevelRing` draws from these.
 */
export const DIAGRAM_SHAPE = {
  cardRadius: 12,
  /** A behavior's pill: round ends on a card of one line, rounded corners on a taller one. */
  pillRadius: 28,
  frameRadius: 16,
  bevel: 12,
  ringOut: 4,
} as const;

/** The diagrams' accent in the dark: the ink of the brand's light variant. */
const DIAGRAM_ACCENT_DARK = 'var(--mantine-color-brand-light-color)';

/**
 * What the views share and Mantine has no variable for, named for what each
 * is for. Every one is declared in `web-types.json` too.
 */
export const cssVariablesResolver: CSSVariablesResolver = (current) => {
  const { gray, dark, brand, red, yellow, stone } = current.colors;
  const edges = relationEdgeTokens(current);
  return {
    variables: {
      // The outline a control takes under the keyboard; each says its own offset.
      '--noesis-focus-ring': '2px solid var(--mantine-color-brand-filled)',
      // The diagrams' one rule for a selection: what has nothing to do with
      // it steps back to this, a card or a frame, and a line further still.
      '--noesis-diagram-dimmed': '0.3',
      '--noesis-diagram-edge-dimmed': '0.2',
      // What a design does to an element, on its card: the colours the
      // change marks and badges take everywhere (CHANGE_COLOUR), filled, so
      // a mark, a fill and an edge read in either scheme — a modification's
      // amber is per scheme, below, as its filled shade is too dark on the
      // light; and how much of the colour a card's fill and its edge take.
      '--noesis-diagram-change-added': 'var(--mantine-color-green-filled)',
      '--noesis-diagram-change-removed': 'var(--mantine-color-red-filled)',
      '--noesis-diagram-change-fill': '14%',
      '--noesis-diagram-change-edge': '45%',
      // A changed module's wash: fainter than a card's, as what it holds
      // shows through it.
      '--noesis-diagram-change-module-fill': '3%',
      // A slot's type, in the text's own ink (see --noesis-diagram-slot-line).
      '--noesis-diagram-slot-word': 'var(--mantine-color-text)',
      // Their shapes (DIAGRAM_SHAPE), and a card's lift, more under the pointer.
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
      // Quieter than the text, with a step more contrast than Mantine's dimmed.
      '--noesis-secondary-text': gray[7],
      '--noesis-architecture-edge': gray[6],
      // Every diagram's surfaces, the exploration's and the architecture's:
      // white cards on a hairline; a module a frame of warm stone, a
      // building block (or a domain core) white as a card, edged in grey, so
      // the two read apart. No node is blue — blue is the selection's — nor
      // green, amber or red, which say what a design does to it.
      // Every diagram's canvas: a light grey, dotted two shades darker, so
      // the white blocks and cards on it read as things laid on it.
      '--noesis-diagram-canvas': gray[1],
      '--noesis-diagram-dots': gray[4],
      // A canvas's own toolbar and the rule between its groups.
      '--noesis-diagram-toolbar': gray[0],
      '--noesis-diagram-divider': gray[3],
      // A note on a diagram: a box of its own words, a warm paper.
      '--noesis-diagram-note': yellow[0],
      // A frame's title under the pointer, and the name a ring is labelled with.
      '--noesis-diagram-frame-title-hover': alpha(current.white, 0.9),
      '--noesis-diagram-ring-label': brand[8],
      '--noesis-diagram-card': current.white,
      // The icons on a changed card, in its change's colour: a shade dark
      // enough to hold on the card's tinted fill at least the contrast the
      // gray ones hold on a plain card (3.3:1).
      '--noesis-diagram-change-added-ink': 'var(--mantine-color-green-9)',
      '--noesis-diagram-change-modified': 'var(--mantine-color-amber-5)',
      '--noesis-diagram-change-modified-ink': 'var(--mantine-color-amber-7)',
      '--noesis-diagram-change-removed-ink': 'var(--mantine-color-red-8)',
      '--noesis-diagram-card-border': gray[3],
      '--noesis-diagram-card-border-hover': gray[4],
      '--noesis-diagram-module': alpha(stone[2], 0.3),
      '--noesis-diagram-module-border': stone[3],
      // From furthest off, where modules alone are read, their edge is darker.
      '--noesis-diagram-module-border-far': stone[5],
      // From further off the exploration has no edges but soft layers, each
      // laid on the one that holds it: the modules' washes deepen, and the
      // blocks stay white on them.
      '--noesis-diagram-far-canvas': gray[1],
      '--noesis-diagram-far-module': alpha(stone[4], 0.13),
      '--noesis-diagram-far-block': current.white,
      '--noesis-diagram-far-behavior': gray[2],
      '--noesis-diagram-block': current.white,
      '--noesis-diagram-block-border': gray[4],
      // A slot on a card, in its details and its popup: one neutral ink,
      // whatever it is — state, input or output — as its place in the
      // signature says that; a colour is left for what a design changes.
      '--noesis-diagram-slot-line': gray[4],
      // What is not designed: a caller, an adapter.
      '--noesis-diagram-external': current.white,
      // The diagrams' accent: what is in hand, its ring, and what it reaches.
      '--noesis-diagram-selection': brand[5],
      '--noesis-diagram-selection-ring': brand[1],
      '--noesis-diagram-related': brand[3],
      // The selection's own relations, drawn over the rest.
      '--noesis-diagram-highlight': brand[6],
      // A relation's word sits on a small pill; the pill of the selection's
      // own in its tint. Each kind's own look is in RELATION_EDGES.
      ...edges.light,
      // All the relations between two modules, as one neutral line: its
      // pill says, in each kind's colour, how many of each it carries.
      '--noesis-diagram-bundle': gray[5],
      // The ring at each end of it, where it leaves a frame.
      '--noesis-diagram-bundle-port': gray[6],
      '--noesis-diagram-edge-label': current.white,
      '--noesis-diagram-edge-label-border': gray[3],
      '--noesis-diagram-edge-highlight-label': brand[0],
      '--noesis-diagram-edge-highlight-label-border': brand[3],
      '--noesis-diagram-edge-highlight-word': brand[7],
      // Calls a sequence folds away: a hatch, and its dashed edge; and the
      // lifeline of what the sequence is read for, tinted in the accent.
      '--noesis-diagram-folded': alpha(gray[4], 0.35),
      '--noesis-diagram-folded-shown': alpha(gray[4], 0.05),
      '--noesis-diagram-folded-border': gray[5],
      '--noesis-diagram-lane': alpha(brand[5], 0.08),
      '--noesis-requirement-quote': gray[0],
      '--noesis-requirement-gap': red[8],
      // The app's navigation: a tinted rail with white surfaces raised on it.
      '--noesis-rail-background': gray[1],
      '--noesis-rail-border': gray[2],
      '--noesis-rail-surface': current.white,
      // The brand book's navy and cyan, the mark's two colours.
      '--noesis-brand-mark': '#2b2d3c',
      // A modification's word on its light badge, and its mark in the tree,
      // in the amber the diagrams use rather than Mantine's darkest shade,
      // which reads brown: 4.5:1 on the badge's tint.
      '--mantine-color-amber-light-color': 'var(--mantine-color-amber-7)',
    },
    dark: {
      ...softLightVariant(current),
      '--noesis-secondary-text': dark[1],
      '--noesis-architecture-edge': dark[2],
      // The diagrams in the dark: each frame a see-through wash of near
      // black, so a frame inside another is a step darker, as the light's
      // washes of stone deepen; the cards a grey over them on a hairline. A
      // module edged in stone, a building block in grey, what is not
      // designed a flat grey; the accent, the selection's alone, a pale
      // blue. A frame's edge holds 3:1 against what it bounds.
      '--noesis-diagram-canvas': dark[7],
      '--noesis-diagram-dots': dark[4],
      '--noesis-diagram-toolbar': dark[6],
      '--noesis-diagram-divider': dark[4],
      '--noesis-diagram-note': dark[6],
      '--noesis-diagram-frame-title-hover': dark[5],
      '--noesis-diagram-ring-label': dark[1],
      '--noesis-diagram-card': dark[6],
      // Light enough on the dark tinted fill to hold the gray icons'
      // contrast on a plain card (4.1:1).
      '--noesis-diagram-change-added-ink': 'var(--mantine-color-green-5)',
      '--noesis-diagram-change-modified': 'var(--mantine-color-amber-6)',
      '--noesis-diagram-change-modified-ink': 'var(--mantine-color-amber-5)',
      '--noesis-diagram-change-removed-ink': 'var(--mantine-color-red-5)',
      '--noesis-diagram-card-border': dark[4],
      '--noesis-diagram-card-border-hover': dark[3],
      '--noesis-diagram-module': alpha(dark[9], 0.3),
      '--noesis-diagram-module-border': stone[5],
      '--noesis-diagram-module-border-far': stone[3],
      // The soft layers in the dark: each a step lighter than what holds it.
      '--noesis-diagram-far-canvas': '#17181a',
      '--noesis-diagram-far-module': alpha(current.white, 0.05),
      '--noesis-diagram-far-block': alpha(current.white, 0.07),
      '--noesis-diagram-far-behavior': alpha(current.white, 0.08),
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

/**
 * How each kind of relation is drawn on the exploration, all of it here: its
 * line (and arrow) and its word, in the light and in the dark, and its
 * dashes — a dash and a gap in pixels of the line, and the seconds they
 * take to move one length along when the edges run. What a block holds as
 * state reads as a dependency resting: a soft blue in short dots drifting
 * slowly; what a behavior takes as input, teal, and gives back as output,
 * orange, in the same short dots, the two sides of a signature told apart
 * by colour alone; what a block extends as a kinship standing: a grey in
 * longer dashes, slower still; what a block works with as a dependency
 * resting too, but held to work with rather than to be: cyan, in middling
 * dashes a little slower than state's; what a behavior invokes as a call going:
 * violet in long dashes moving fast; what an actor performs as work done
 * by hand: green in middling dashes at an easy pace; what the build ships,
 * provides and runs as its structure, quiet: grape in fine dots, slow; what
 * a layer places as a slice of the code, not an artifact: yellow in sparse
 * dots, slower still. A quiet line may have a word of a
 * stronger ink. Its arrow's shape is the canvas's to draw (EDGE_ARROW in
 * relation-colors.ts).
 */
function relationEdges({
  colors: { brand, gray, violet, teal, orange, green, cyan, grape },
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
    collaborator: {
      line: { light: cyan[6], dark: cyan[4] },
      word: { light: cyan[8], dark: cyan[2] },
      dash: 6,
      gap: 4,
      seconds: 0.9,
    },
    invokes: {
      line: { light: violet[6], dark: violet[2] },
      word: { light: violet[6], dark: violet[2] },
      dash: 10,
      gap: 5,
      seconds: 0.35,
    },
    performs: {
      line: { light: green[6], dark: green[4] },
      word: { light: green[8], dark: green[2] },
      dash: 4,
      gap: 3,
      seconds: 0.7,
    },
    provides: {
      line: { light: grape[5], dark: grape[4] },
      word: { light: grape[8], dark: grape[2] },
      dash: 2,
      gap: 3,
      seconds: 1.2,
    },
  };
}

/** The relations' looks as tokens: `--noesis-diagram-edge-<kind>[-word|-dash|-gap|-time]`. */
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

/**
 * The `light` variant in the dark — a badge, a light button, an active nav
 * row, an icon tile — as a wash of the colour over the page with a pale ink.
 * Mantine 9 paints it as shade 9 darkened by half instead, a deep saturated
 * block that sinks into the dark surfaces around it rather than standing on
 * them. Every colour of the theme alike, so no view has to correct it.
 */
function softLightVariant(theme: MantineThemeOf) {
  return Object.fromEntries(
    Object.entries(theme.colors).flatMap(([name, shades]) => [
      [`--mantine-color-${name}-light`, alpha(shades[4], 0.15)],
      [`--mantine-color-${name}-light-hover`, alpha(shades[4], 0.22)],
      [`--mantine-color-${name}-light-color`, shades[2]],
    ]),
  );
}

// `index.html` reads the same key.
const COLOR_SCHEME_KEY = 'noesis.shell.colorScheme';

export const colorSchemeManager = localStorageColorSchemeManager({
  key: COLOR_SCHEME_KEY,
});
