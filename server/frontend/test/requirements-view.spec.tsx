import { mock, describe, expect, it } from 'bun:test';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { DesignDocument } from '#backend/app/design-docs/design-doc.ts';
import { outlineOf } from '../src/features/design-docs/design-doc-outline';
import { DesignDocSurface } from '../src/features/design-docs/ui/design-doc-surface';
import { RequirementsView } from '../src/features/design-docs/ui/requirements/requirements-view';
import {
  Location,
  RuleBody,
} from '../src/features/design-docs/ui/requirements/rule-entry';
import { MantineProvider } from '../src/shared/design-system/provider';
import { requirementsFixture } from './fixtures/design-doc-requirements.fixture';

void mock.module(
  '../src/features/design-docs/ui/element-details/markdown-reading.tsx',
  () => ({
    MarkdownReading: ({ markdown }: { markdown: string }) => (
      <span data-markdown>{markdown}</span>
    ),
  }),
);

async function render(
  selected: string | null = null,
  at = '/',
): Promise<string> {
  const document = DesignDocument.parse(requirementsFixture);
  const detail = { document, outline: outlineOf(document) };
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <DesignDocSurface document={detail.document}>
          <RequirementsView
            changeId="2026-01-01-refunds"
            detail={detail}
            selected={selected}
            query=""
            onSelect={() => {}}
            onQuery={() => {}}
          />
        </DesignDocSurface>
      ),
    }),
    history: createMemoryHistory({ initialEntries: [at] }),
  }) as never as { load: () => Promise<void> };
  await router.load();
  return renderToStaticMarkup(
    <MantineProvider>
      <RouterProvider router={router as never} />
    </MantineProvider>,
  );
}

const page = await render();

const headings = [...page.matchAll(/<h([1-6])[^>]*>(.*?)<\/h\1>/g)].map(
  ([, level, text]) => [Number(level), text?.replace(/<[^>]+>/g, '')] as const,
);

const ruleNamed = (name: string) => {
  const start = page.indexOf(`>${name}</h3>`);
  const rest = page.slice(start + name.length);
  const end = rest.search(/<h[23][ >]/);
  return end === -1 ? rest : rest.slice(0, end);
};

describe('RequirementsView', () => {
  it('heads the page with the document, once', () => {
    const first = headings.filter(([level]) => level === 1);
    expect(first).toEqual([[1, 'Partial refunds']]);
  });

  it('heads each problem, then the other decisions, the rules and the unsolved problems', () => {
    expect(headings.filter(([level]) => level === 2)).toEqual([
      [2, 'Only whole orders are refunded'],
      [2, 'Refunds are not seen'],
      [2, 'No record of refunds'],
      [2, 'Other decisions'],
      [2, 'Rules'],
      [2, 'Unsolved problems'],
    ]);
  });

  it('never skips a heading level on the way down', () => {
    for (const [index, [level]] of headings.entries()) {
      const previous = headings[index - 1]?.[0] ?? 0;
      expect(level).toBeLessThanOrEqual(previous + 1);
    }
  });

  it('lists a decision under every problem it solves, and a rule once', () => {
    const times = (name: string) =>
      headings.filter(([level, text]) => level === 3 && text === name).length;
    expect(times('Refund by line')).toBe(2);
    expect(times('Refund never exceeds paid amount')).toBe(1);
  });

  it('reads a decision by its circumstances, its choice and why', () => {
    const decision = ruleNamed('Refund by line').replace(/<[^>]+>/g, ' ');
    expect(decision).toMatch(
      /Circumstances\s+Most returns are of a single line/,
    );
    expect(decision).toMatch(/Choice\s+By line/);
    expect(decision).toMatch(/Rationale\s+Less waiting\./);
  });

  it('says so of a problem no decision solves', () => {
    const problem = page.slice(
      page.indexOf('data-entry="problem:problem|No record of refunds"'),
    );
    expect(problem).toContain(
      'No decision of this design solves this problem.',
    );
  });

  it('counts the problems, the decisions, the rules and the gaps at the top', () => {
    const text = page.replace(/<[^>]+>/g, '');
    expect(text).toContain('3 problems');
    expect(text).toContain('4 rules');
    expect(text).toContain('2 decisions');
    expect(text).toContain('1 unsolved problem');
    expect(text).toContain('1 rule without verification');
    expect(page.match(/data-gap="true"/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('says so of a rule no scenario verifies', () => {
    expect(ruleNamed('A refund is issued within a second')).toContain(
      'No scenario verifies this rule',
    );
  });

  it('reads a rule verified by its scenarios as given, when and then', () => {
    const rule = ruleNamed('Refund never exceeds paid amount');
    expect(rule).toMatch(/<h4[^>]*>.*Scenarios<\/h4>/);
    expect(rule).toMatch(/aria-expanded="true"/);
    expect(rule).toContain('Refunding more than was paid');
    expect(rule).toContain('support refunds 120');
  });

  it('places every rule under its name, with nothing to open first', () => {
    const rule = ruleNamed('Refund never exceeds paid amount');
    const text = rule.replace(/<[^>]+>/g, '');
    expect(text).toContain('Validation · refunds › issue');
    expect(text).toContain('Support never pays out more than came in.');
    expect(rule).not.toContain('aria-expanded="false"');
    expect(rule).not.toMatch(/hidden=""/);
  });

  it('shows of a modified rule what it changes', () => {
    const rule = ruleNamed('Order total counts refunds');
    expect(rule).toContain('modified');
    expect(rule).toContain('An order total subtracts what was refunded.');
    expect(rule).not.toContain('>changed<');
    expect(rule).not.toMatch(/<dt[^>]*>Kind<\/dt>/);
    expect(rule).toContain('Scenarios unchanged');
    expect(rule).not.toContain('No scenario verifies this rule');
  });

  it('lists a removed rule with its element alone', () => {
    const rule = ruleNamed('Paid orders are final');
    expect(rule).toContain('removed');
    expect(rule).not.toContain('<button');
    expect(rule).toMatch(/<dt[^>]*>Module<\/dt><dd[^>]*>orders<\/dd>/);
  });

  it('links a rule to its element in the model view', () => {
    expect(ruleNamed('Refund never exceeds paid amount')).toContain(
      'href="/changes/2026-01-01-refunds/design-docs/2026-01-01-partial-refunds?node=behavior%7Csales.refunds.Refund.issue"',
    );
  });

  it('keeps the other views’ places in a link to the model', async () => {
    const elsewhere = await render(
      null,
      '/?view=requirements&entry=there&arch=here',
    );
    expect(elsewhere).toContain(
      '?entry=there&amp;arch=here&amp;node=behavior%7Csales.refunds.Refund.issue"',
    );
  });

  it('names the module where a rule lives and marks a changed rationale', () => {
    const placed: Parameters<typeof Location>[0]['placed'] = {
      id: 'rule|a.A rule',
      name: 'A rule',
      element: { id: 'behavior|a.B.do', name: 'do', kind: 'behavior' },
      module: { id: 'module|a', name: 'a' },
      scenarios: {},
      change: 'modified',
      rule: {
        id: 'rule|a.A rule',
        rationale: { value: 'Because.', author: 'agent' },
      },
    };
    const html = renderToStaticMarkup(
      <MantineProvider>
        <Location placed={placed} element="do" />
        <RuleBody rule={placed.rule} />
      </MantineProvider>,
    );
    expect(html.replace(/<[^>]+>/g, '')).toContain('a › do');
    expect(html).toContain('>changed<');
    expect(html).toMatch(/<dt[^>]*>Rationale<\/dt><dd[^>]*>Because\.<\/dd>/);
  });

  it('reads a rule written in parts part by part, its algorithm as steps', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <RuleBody
          rule={{
            id: 'rule|a.A rule',
            description: {
              value:
                'Trigger: a refund is asked. Algorithm: 1. Sum what was paid. 2. Refuse the excess.',
              author: 'agent',
            },
          }}
        />
      </MantineProvider>,
    );
    expect(html).toMatch(/<dt[^>]*>Trigger<\/dt>/);
    expect(html).toMatch(/<dt[^>]*>Algorithm<\/dt>/);
    expect(html.match(/<li/g)).toHaveLength(2);
  });

  it('puts the problems, their decisions and the rules in a tree beside the document', () => {
    expect(page).toContain('role="tree" aria-label="Requirements outline"');
    const row = (name: string) =>
      new RegExp(
        `<li role="treeitem"[^>]*data-kind="([a-z]+)"[^>]*>(?:(?!</li>|<li).)*>${name}</span>`,
      ).exec(page)?.[1];
    expect(row('Only whole orders are refunded')).toBe('problem');
    expect(row('Refund by line')).toBe('decision');
    expect(row('A refund is issued within a second')).toBe('rule');
    expect(row('Rules')).toBe('group');
  });

  it('marks each entry with the path of its row in the tree', () => {
    expect(page).toContain('data-entry="problem:problem|Refunds are not seen"');
    expect(page).toContain(
      'data-entry="rules/rule:rule|sales.refunds.Refund never exceeds paid amount"',
    );
  });

  it('marks the entry the address names as the reader’s place, and the row of it in the tree', async () => {
    const path = 'rules/rule:rule|sales.orders.Paid orders are final';
    const at = await render(path);
    expect(at).toMatch(
      new RegExp(
        `data-entry="${path.replaceAll('|', '\\|')}" aria-current="location"`,
      ),
    );
    expect(at).toMatch(
      new RegExp(
        `aria-selected="true"[^>]*data-path="${path.replaceAll('|', '\\|')}"`,
      ),
    );
  });

  it('lists the problem no decision solves among the gaps', () => {
    const gaps = page.slice(page.indexOf('>Unsolved problems</h2>'));
    expect(gaps).toMatch(/<h3[^>]*>No record of refunds<\/h3>/);
    expect(gaps).toContain('Finance');
  });
});
