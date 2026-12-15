import type { MantineTheme } from '#/shared/design-system/hooks.ts';

export interface DiagramTheme {
  background?: string;
  primaryColor?: string;
  primaryBorderColor?: string;
  primaryTextColor?: string;
  secondaryColor?: string;
  secondaryBorderColor?: string;
  secondaryTextColor?: string;
  tertiaryColor?: string;
  tertiaryBorderColor?: string;
  tertiaryTextColor?: string;

  mainBkg?: string;
  nodeBkg?: string;
  nodeBorder?: string;
  nodeTextColor?: string;
  clusterBkg?: string;
  clusterBorder?: string;
  titleColor?: string;
  textColor?: string;
  border2?: string;
  flowContainerStroke?: string;

  lineColor?: string;
  arrowheadColor?: string;
  defaultLinkColor?: string;
  edgeLabelBackground?: string;

  errorBkgColor?: string;
  errorTextColor?: string;

  dropShadow?: string | false;
  useGradient?: boolean;
  strokeWidth?: number;
  radius?: number;
  fontFamily?: string;
  fontSize?: string;
}

function palette(theme: MantineTheme, scheme: 'light' | 'dark') {
  const { brand, gray, dark } = theme.colors;

  if (scheme === 'dark') {
    return {
      surface: dark[7],
      nodeFill: dark[8],
      nodeStroke: dark[5],
      nodeText: dark[0],
      clusterFill: dark[6],
      clusterStroke: brand[2],
      line: dark[2],
      labelChip: dark[4],
      labelText: dark[0],
    };
  }

  return {
    surface: gray[0],
    nodeFill: brand[0],
    nodeStroke: brand[3],
    nodeText: brand[9],
    clusterFill: gray[1],
    clusterStroke: gray[4],
    line: gray[7],
    labelChip: gray[7],
    labelText: theme.white,
  };
}

export function diagramTheme(
  theme: MantineTheme,
  scheme: 'light' | 'dark',
): DiagramTheme {
  const colours = palette(theme, scheme);

  return {
    background: colours.surface,
    primaryColor: colours.nodeFill,
    primaryBorderColor: colours.nodeStroke,
    primaryTextColor: colours.nodeText,
    secondaryColor: colours.labelChip,
    tertiaryColor: colours.clusterFill,
    tertiaryBorderColor: colours.clusterStroke,
    lineColor: colours.line,
    useGradient: false,
    dropShadow: asDropShadow(theme.shadows.xs),
    fontFamily: theme.fontFamily,
  };
}

export function diagramCss(
  theme: MantineTheme,
  scheme: 'light' | 'dark',
): string {
  const { labelChip, labelText } = palette(theme, scheme);

  return [
    `.labelBkg.labelBkg { background: ${labelChip}; border: none; border-radius: ${theme.radius.sm}; padding: 2px 6px; }`,
    `.edgeLabel.edgeLabel { background-color: transparent; color: ${labelText}; }`,
    '.edgeLabel.edgeLabel p { background-color: transparent; margin: 0; }',
  ].join('\n');
}

export function asDropShadow(boxShadow: string): string {
  return splitOutsideBrackets(boxShadow, /,/)
    .map(asDropShadowLayer)
    .filter((layer) => layer !== null)
    .join(' ');
}

function asDropShadowLayer(layer: string): string | null {
  const parts = splitOutsideBrackets(layer, /\s/);
  if (parts.includes('inset')) return null;

  const [x, y, blur = '0'] = parts.filter(isLength);
  if (x === undefined || y === undefined) return null;

  const colour = parts.find((part) => part !== 'inset' && !isLength(part));
  return `drop-shadow(${x} ${y} ${blur}${colour ? ` ${colour}` : ''})`;
}

function splitOutsideBrackets(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < text.length; at += 1) {
    const character = text[at] ?? '';
    if (character === '(') depth += 1;
    else if (character === ')') depth -= 1;
    else if (depth === 0 && separator.test(character)) {
      parts.push(text.slice(start, at));
      start = at + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

const LENGTH = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:px|rem|em|%)?$/;

function isLength(part: string): boolean {
  return part.startsWith('calc(') || LENGTH.test(part);
}
