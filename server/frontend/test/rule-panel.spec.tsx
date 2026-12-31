import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { RulePanel } from '../src/features/design-docs/element-reader';
import { MantineProvider } from '../src/shared/design-system/provider';
import { CONFIRMED_PRICES_RULE, design } from './ecommerce';

const draw = (id: string, document = design) =>
  renderToStaticMarkup(
    <MantineProvider>
      <RulePanel
        id={id}
        document={document}
        onSelectElement={() => {}}
        onMinimize={() => {}}
      />
    </MantineProvider>,
  );

const linksUnder = (html: string, label: string) => {
  const [, list = ''] =
    new RegExp(`>${label}</span>.*?<ul[^>]*>(.*?)</ul>`).exec(html) ?? [];
  return [...list.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(
    ([, name]) => name,
  );
};

const SCENARIOS = /<h3[^>]*>(?:<svg.*?<\/svg>)?Scenarios<\/h3>/;

describe('The details of a rule', () => {
  const html = draw(CONFIRMED_PRICES_RULE);

  it('name the rule and its kind', () => {
    expect(html).toMatch(/>Rule · Validation<\/span>/);
    expect(html).toMatch(
      /<h2[^>]*>Order is placed only with confirmed prices<\/h2>/,
    );
  });

  it('say which building block and which behavior tell it', () => {
    expect(linksUnder(html, 'Building block')).toEqual([
      'WholesaleOrderingService',
    ]);
    expect(linksUnder(html, 'Behavior')).toEqual(['Place wholesale order']);
    expect(html).not.toContain('>Manual process</span>');
  });

  it('show every scenario that illustrates it, open, with its steps', () => {
    expect(html).toMatch(SCENARIOS);
    expect(
      [...html.matchAll(/data-scenario="\d+"/g)].map(([found]) => found),
    ).toHaveLength(2);
    expect(html).toContain('title="Order with confirmed prices is placed"');
    expect(html).toContain(
      'title="Order without confirmed prices is not placed"',
    );
    expect(html).not.toContain('aria-expanded="false"');
    for (const word of ['Given', 'When', 'Then'])
      expect(html).toContain(`>${word}</dt>`);
  });

  it('say so when no scenario illustrates it', () => {
    const bare = draw(CONFIRMED_PRICES_RULE, {
      ...design,
      scenarios: { ...design.scenarios, added: [] },
    });
    expect(bare).toContain('No scenario illustrates it.');
    expect(bare).not.toMatch(SCENARIOS);
  });

  it('have a way to minimize them', () => {
    expect(html).toContain('aria-label="Minimize the details"');
  });
});
