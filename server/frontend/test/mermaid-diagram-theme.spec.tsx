import { expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  type MantineTheme,
  useMantineTheme,
} from '../src/shared/design-system/hooks';
import { MantineProvider } from '../src/shared/design-system/provider';
import { theme } from '../src/shared/design-system/theme';
import {
  asDropShadow,
  diagramCss,
  type DiagramTheme,
  diagramTheme,
} from '../src/shared/ui/mermaid-diagram-theme';

function paletteOf(scheme: 'light' | 'dark'): DiagramTheme {
  return painted((theme) => diagramTheme(theme, scheme));
}

function cssOf(scheme: 'light' | 'dark'): string[] {
  return painted((theme) => diagramCss(theme, scheme))
    .split('\n')
    .map((rule) => rule.trim())
    .filter((rule) => rule !== '');
}

function ruleOf(scheme: 'light' | 'dark', selector: string): string {
  const rule = cssOf(scheme).find((rule) => rule.startsWith(`${selector} {`));
  expect(rule).toBeDefined();
  return rule ?? '';
}

function painted<T>(paint: (theme: MantineTheme) => T): T {
  function Probe() {
    return <div data-palette={JSON.stringify(paint(useMantineTheme()))} />;
  }
  const html = renderToStaticMarkup(
    <MantineProvider theme={theme}>
      <Probe />
    </MantineProvider>,
  );
  const written = /data-palette="([^"]*)"/.exec(html)?.[1] ?? '';
  return JSON.parse(written.replaceAll('&quot;', '"')) as T;
}

it('hands mermaid colours it can compute on, never CSS variables', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, value] of Object.entries(paletteOf(scheme))) {
      if (!name.toLowerCase().includes('color') && name !== 'background') {
        continue;
      }
      expect(value).not.toContain('var(');
      expect(value).toMatch(/^#[0-9a-f]{3,8}$/i);
    }
  }
});

it('paints the two colour schemes apart', () => {
  const light = paletteOf('light');
  const dark = paletteOf('dark');
  expect(light.primaryColor).not.toBe(dark.primaryColor);
  expect(light.background).not.toBe(dark.background);
});

it('strokes a node with a solid border rather than a gradient', () => {
  expect(paletteOf('light').useGradient).toBe(false);
  expect(paletteOf('dark').useGradient).toBe(false);
});

it('turns a Mantine box-shadow into the filter mermaid sets', () => {
  expect(
    asDropShadow(
      '0 0.0625rem 0.1875rem rgba(0, 0, 0, 0.05), 0 0.0625rem 0.125rem rgba(0, 0, 0, 0.1)',
    ),
  ).toBe(
    'drop-shadow(0 0.0625rem 0.1875rem rgba(0, 0, 0, 0.05)) drop-shadow(0 0.0625rem 0.125rem rgba(0, 0, 0, 0.1))',
  );
});

it('reads a layer whose colour leads it, and drops the spread', () => {
  expect(
    asDropShadow('rgba(0, 0, 0, 0.05) 0 0.625rem 0.9375rem -0.3125rem'),
  ).toBe('drop-shadow(0 0.625rem 0.9375rem rgba(0, 0, 0, 0.05))');
});

it('splits on the commas between layers, never the ones inside a colour', () => {
  const converted = asDropShadow(
    '0 1px 3px rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.04) 0 7px 7px -5px',
  );
  expect(converted.match(/drop-shadow\(/g)).toHaveLength(2);
  expect(converted).toContain('drop-shadow(0 1px 3px rgba(0, 0, 0, 0.05))');
  expect(converted).toContain('drop-shadow(0 7px 7px rgba(0, 0, 0, 0.04))');
});

it('leaves out an inset layer, which a filter cannot paint', () => {
  expect(asDropShadow('inset 0 1px 2px #000, 0 2px 4px #333')).toBe(
    'drop-shadow(0 2px 4px #333)',
  );
});

it('gives the diagram the shadow the rest of the app is raised by', () => {
  const shadow = paletteOf('light').dropShadow;
  expect(shadow).toContain('drop-shadow(');
  expect(shadow).not.toContain('box-shadow');
  expect(shadow).not.toContain('185,185,185');
});

it('keeps a length that a resolved Mantine theme wraps in calc()', () => {
  expect(
    asDropShadow(
      'rgba(0, 0, 0, 0.05) 0 calc(0.625rem * var(--mantine-scale)) calc(0.9375rem * var(--mantine-scale)) calc(-0.3125rem * var(--mantine-scale))',
    ),
  ).toBe(
    'drop-shadow(0 calc(0.625rem * var(--mantine-scale)) calc(0.9375rem * var(--mantine-scale)) rgba(0, 0, 0, 0.05))',
  );
});

it('refuses a variable mermaid would silently ignore', () => {
  const named: DiagramTheme = { nodeBorder: '#000' };
  expect(named.nodeBorder).toBe('#000');

  // @ts-expect-error 'nodeBorderr' is not a mermaid theme variable
  const misspelled: DiagramTheme = { nodeBorderr: '#000' };
  expect(misspelled).toBeDefined();

  // @ts-expect-error dropShadow is a filter value, never a box-shadow number
  const wrongType: DiagramTheme = { dropShadow: 4 };
  expect(wrongType).toBeDefined();
});

it('outweighs the rule it replaces rather than merely following it', () => {
  for (const rule of cssOf('light')) {
    const selector = rule.slice(0, rule.indexOf('{')).trim();
    const first = selector.split(/[\s,]+/)[0] ?? '';
    expect(first.split('.').length).toBeGreaterThan(2);
  }
});

it('leans on specificity rather than !important, and carries no comments', () => {
  const css = cssOf('dark').join('\n');
  expect(css).not.toContain('!important');
  expect(css).not.toContain('/*');
});

it('writes colours a browser can read, never a doubled hash', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const css = cssOf(scheme).join('\n');
    expect(css).not.toMatch(/##/);
    for (const [colour] of css.matchAll(/#[0-9a-f]+/gi)) {
      expect(colour).toMatch(/^#[0-9a-f]{3,8}$/i);
    }
  }
});

it('paints an edge label on the line in the light, on a chip of its own in the dark', () => {
  const line = paletteOf('light').lineColor;
  expect(line).toBeDefined();
  expect(ruleOf('light', '.labelBkg.labelBkg')).toContain(
    `background: ${line};`,
  );
  expect(ruleOf('dark', '.labelBkg.labelBkg')).toContain(
    'background: #424242;',
  );
  expect(paletteOf('dark').lineColor).not.toBe('#424242');
  expect(paletteOf('light').secondaryColor).toBe(line);
  expect(paletteOf('dark').secondaryColor).toBe('#424242');
  expect(cssOf('light')).not.toEqual(cssOf('dark'));
});

it('leaves the chip unoutlined, the fill being the whole of it', () => {
  for (const scheme of ['light', 'dark'] as const) {
    expect(ruleOf(scheme, '.labelBkg.labelBkg')).toContain('border: none;');
  }
});

it('writes an edge label at 4.5:1 on its chip, in either scheme', () => {
  expect(ruleOf('light', '.edgeLabel.edgeLabel')).toContain('color: #fff;');
  expect(ruleOf('dark', '.edgeLabel.edgeLabel')).toContain('color: #C9C9C9;');
});
