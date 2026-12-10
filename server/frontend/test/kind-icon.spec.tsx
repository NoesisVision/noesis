import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { KindIcon } from '../src/features/design-docs/ui/model-tree/kind-icon';

const iconName = (html: string) => /tabler-icon-([a-z0-9-]+)/.exec(html)?.[1];

describe('KindIcon', () => {
  it.each([
    ['building_block', 'repository', 'database'],
    ['building_block', 'query', 'circle-letter-q'],
    ['building_block', 'dto', 'transfer'],
    ['building_block', 'gateway', 'world'],
    ['building_block', 'provider', 'plug-connected'],
    ['building_block', 'publisher', 'speakerphone'],
    ['building_block', 'in_adapter', 'login-2'],
    ['building_block', 'out_adapter', 'logout-2'],
    ['building_block', 'technical_service', 'tool'],
    ['deployable_unit', null, 'package'],
    ['library', null, 'books'],
    ['layer', null, 'stack-2'],
    ['deployment_container', null, 'server'],
    ['rule', 'validation', 'shield'],
    ['rule', 'state_change', 'status-change'],
    ['rule', 'post', 'checks'],
    ['rule', 'computation', 'math-function'],
    ['rule', 'coordination', 'sitemap'],
    ['rule', 'configuration', 'adjustments'],
  ] as const)('draws a %s by its pattern %s', (kind, pattern, icon) => {
    expect(
      iconName(
        renderToStaticMarkup(<KindIcon kind={kind} pattern={pattern} />),
      ),
    ).toBe(icon);
  });

  it.each([
    ['no pattern', 'building_block', null, 'blocks'],
    ['an unknown pattern', 'building_block', 'saga', 'blocks'],
    ['a property typed like a pattern', 'property', 'event', 'point'],
    ['a behavior, which has none', 'behavior', null, 'activity'],
  ] as const)('falls back to the kind for %s', (_, kind, pattern, icon) => {
    expect(
      iconName(
        renderToStaticMarkup(<KindIcon kind={kind} pattern={pattern} />),
      ),
    ).toBe(icon);
  });

  it.each([
    ['building_block', 'event', 'event'],
    ['building_block', 'query', 'query'],
    ['building_block', 'command', 'command'],
  ] as const)('tones a %s patterned %s as a %s', (kind, pattern, tone) => {
    expect(
      renderToStaticMarkup(<KindIcon kind={kind} pattern={pattern} />),
    ).toContain(`data-tone="${tone}"`);
  });

  it.each([
    ['a pattern that is no message', 'building_block', 'aggregate'],
    ['a property typed like one', 'property', 'event'],
    ['a behavior', 'behavior', null],
  ] as const)('gives no tone to %s', (_, kind, pattern) => {
    expect(
      renderToStaticMarkup(<KindIcon kind={kind} pattern={pattern} />),
    ).not.toContain('data-tone');
  });
});
