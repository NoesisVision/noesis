import { describe, expect, it, mock } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { architectureOf } from '../src/features/design-docs/design-doc-architecture';
import {
  outlineOf,
  partPathOf,
} from '../src/features/design-docs/design-doc-outline';
import { invokedBy, isInvocation } from '../src/features/design-docs/people';
import { scenariosOf } from '../src/features/design-docs/ui/element-details/body/scenarios-of';
import { ElementDetail } from '../src/features/design-docs/ui/element-details/element-detail';
import { outlineTree } from '../src/features/design-docs/ui/model-tree/outline-tree';
import { MantineProvider } from '../src/shared/design-system/provider';

void mock.module(
  '../src/features/design-docs/ui/element-details/markdown-reading.tsx',
  () => ({
    MarkdownReading: ({ markdown }: { markdown: string }) => (
      <span data-markdown>{markdown}</span>
    ),
  }),
);

const plain = <const T,>(value: T) => ({ value, author: 'agent' as const });

const AGENT = 'actor|Support agent';
const CLERK = 'actor|Clerk';
const REFUND = 'manual_process|Refund a returned order';
const CLOSE = 'manual_process|Close the day';
const ISSUE = 'behavior|sales.refunds.RefundService.issue';
const MARK = 'behavior|sales.orders.OrderService.markRefunded';
const COUNT = 'behavior|sales.refunds.RefundDesk.countTill';
const RECEIPT = 'rule|sales.refunds.Receipt checked by hand';
// A scenario of a manual process: its id has the process's name alone before its own.
const PARTIAL = 'scenario|Refund a returned order.Refunding part of a return';

const document = {
  id: 'doc',
  name: 'Refunds',
  description: '',
  buildingBlocks: {
    added: [
      {
        id: 'building_block|sales.refunds.RefundService',
        type: plain('application_service'),
      },
      {
        id: 'building_block|sales.orders.OrderService',
        type: plain('application_service'),
      },
      {
        id: 'building_block|sales.refunds.RefundDesk',
        type: plain('application_service'),
      },
    ],
  },
  behaviors: {
    added: [{ id: ISSUE }, { id: MARK }, { id: COUNT }],
  },
  rules: {
    added: [
      {
        id: RECEIPT,
        name: plain('Receipt checked by hand'),
        kind: plain('validation'),
        description: plain('The agent checks the receipt before refunding.'),
        needs: plain([]),
      },
    ],
  },
  scenarios: {
    added: [
      {
        id: PARTIAL,
        name: plain('Refunding part of a return'),
        steps: plain([
          { kind: 'given', text: 'an order of two lines, one returned' },
          { kind: 'when', text: 'the agent refunds the return' },
          { kind: 'then', text: 'only the returned line is refunded' },
        ]),
      },
    ],
  },
  actors: {
    added: [
      {
        id: AGENT,
        name: plain('Support agent'),
        definition: plain('Answers customers.'),
      },
    ],
    removed: [CLERK],
  },
  manualProcesses: {
    added: [
      {
        id: REFUND,
        name: plain('Refund a returned order'),
        definition: plain('Checks the returned lines and refunds them.'),
      },
      { id: CLOSE, name: plain('Close the day'), definition: plain('') },
    ],
  },
  relations: {
    added: [
      { kind: 'actor_invokes_behavior', from: AGENT, to: ISSUE },
      { kind: 'manual_process_invokes_behavior', from: REFUND, to: ISSUE },
      { kind: 'manual_process_invokes_behavior', from: REFUND, to: MARK },
      { kind: 'manual_process_invokes_behavior', from: CLOSE, to: COUNT },
      { kind: 'process_governs_rule', from: REFUND, to: RECEIPT },
      {
        kind: 'scenario_illustrates_manual_process',
        from: PARTIAL,
        to: REFUND,
      },
    ],
    removed: [{ kind: 'actor_invokes_behavior', from: CLERK, to: ISSUE }],
  },
} satisfies DesignDocumentInput;

describe('who drives the system', () => {
  it('reads what an actor and a manual process invoke, by block and name, a removed one too', () => {
    expect(
      invokedBy(document, 'manual_process_invokes_behavior', REFUND),
    ).toEqual([
      { behavior: MARK, change: 'added' },
      { behavior: ISSUE, change: 'added' },
    ]);
    expect(invokedBy(document, 'actor_invokes_behavior', AGENT)).toEqual([
      { behavior: ISSUE, change: 'added' },
    ]);
    expect(invokedBy(document, 'actor_invokes_behavior', CLERK)).toEqual([
      { behavior: ISSUE, change: 'removed' },
    ]);
    // Each relation reads only its own kind of invoker.
    expect(invokedBy(document, 'actor_invokes_behavior', REFUND)).toEqual([]);
  });

  it('tells an invocation by an actor or a manual process from any other relation', () => {
    expect(
      document.relations.added.filter(isInvocation).map(({ kind }) => kind),
    ).toEqual([
      'actor_invokes_behavior',
      'manual_process_invokes_behavior',
      'manual_process_invokes_behavior',
      'manual_process_invokes_behavior',
    ]);
  });
});

describe('the outline', () => {
  const outline = outlineOf(document);
  const roots = outline.filter((node) => node.parentPath === null);
  const childrenOf = (path: string) =>
    outline.filter((node) => node.parentPath === path);

  it('roots the actors and the manual processes after the modules, each once', () => {
    expect(roots.map((node) => node.path)).toEqual([
      'module|sales',
      CLERK,
      AGENT,
      CLOSE,
      REFUND,
    ]);
    expect(roots.find((node) => node.path === CLERK)?.change).toBe('removed');
    expect(roots.find((node) => node.path === REFUND)).toMatchObject({
      kind: 'manual_process',
      name: 'Refund a returned order',
      change: 'added',
      depth: 0,
    });
    expect(outline.filter((node) => node.elementId === REFUND)).toHaveLength(1);
  });

  it('gives an actor no children', () => {
    expect(childrenOf(AGENT)).toEqual([]);
    expect(childrenOf(CLERK)).toEqual([]);
  });

  it('holds a manual process’s scenarios and the rules it keeps by hand under it', () => {
    expect(
      childrenOf(REFUND).map(({ path, kind, name, change }) => [
        path,
        kind,
        name,
        change,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [
          partPathOf(REFUND, 'rule', RECEIPT),
          'rule',
          'Receipt checked by hand',
          'added',
        ],
        [
          partPathOf(REFUND, 'scenario', PARTIAL),
          'scenario',
          'Refunding part of a return',
          'added',
        ],
      ]),
    );
    expect(childrenOf(REFUND)).toHaveLength(2);
    expect(childrenOf(CLOSE)).toEqual([]);
  });

  it('shows a manual process only a scenario names, as unchanged', () => {
    const other = 'manual_process|Restock the shelf';
    const scenario = 'scenario|Restock the shelf.Restocking a returned item';
    const named = outlineOf({
      ...document,
      scenarios: {
        added: [{ id: scenario, name: plain('Restocking a returned item') }],
      },
    });
    expect(named.find((node) => node.path === other)).toMatchObject({
      kind: 'manual_process',
      change: 'unchanged',
      parentPath: null,
    });
    expect(
      named.find(
        (node) => node.path === partPathOf(other, 'scenario', scenario),
      ),
    ).toMatchObject({ parentPath: other, change: 'added' });
  });
  it('shows an actor and a manual process only an invocation names, as unchanged', () => {
    const cashier = 'actor|Cashier';
    const restock = 'manual_process|Restock the shelf';
    const named = outlineOf({
      ...document,
      relations: {
        added: [
          ...document.relations.added,
          { kind: 'actor_invokes_behavior', from: cashier, to: COUNT },
          { kind: 'manual_process_invokes_behavior', from: restock, to: MARK },
        ],
      },
    });
    for (const id of [cashier, restock])
      expect(named.find((node) => node.path === id)).toMatchObject({
        change: 'unchanged',
        parentPath: null,
      });
  });
});

describe('the panels', () => {
  const tree = outlineTree(outlineOf(document), []);
  const show = (path: string) => {
    const node = tree.byPath.get(path)!;
    return renderToStaticMarkup(
      <MantineProvider>
        <ElementDetail
          node={node}
          path={tree
            .ancestryOf(path)
            .map((step) => tree.byPath.get(step))
            .filter((step) => step !== undefined)}
          document={document}
          onSelect={() => {}}
          tree={tree}
        />
      </MantineProvider>,
    );
  };

  it('says which behaviors an actor invokes', () => {
    const html = show(AGENT);
    expect(html).toMatch(/<h2[^>]*>Support agent<\/h2>/);
    expect(html).toMatch(/Invokes<\/span> <span[^>]*>1</);
    // By its last segment, opening its row.
    expect(html).toMatch(/<button[^>]*>issue<\/button>/);
    expect(html).not.toContain('Performs');
  });

  it('lists the behaviors a process invokes in no order, by block and name, and the rules it keeps', () => {
    const html = show(REFUND);
    expect(html).toContain('>Behaviors<');
    expect(html).not.toContain('Steps');
    expect(html).not.toContain('Performed by');
    expect(html).toMatch(
      /OrderService\.markRefunded[\s\S]*RefundService\.issue/,
    );
    expect(html).not.toMatch(/\d\. (OrderService|RefundService)/);
    // Each with its module under it.
    expect(html).toMatch(/OrderService\.markRefunded[\s\S]*sales\.orders/);
    expect(html).toContain('Receipt checked by hand');
  });

  it('shows a process’s own scenarios in the column beside its sections', () => {
    const html = show(REFUND);
    expect(html).toContain('>Scenarios<');
    expect(html).toMatch(/<button[^>]*>(<[^>]+>)*Refunding part of a return</);
    const process = tree.byPath.get(REFUND)!;
    expect(
      scenariosOf(process, document).map(({ name, ruleName }) => [
        name,
        ruleName,
      ]),
    ).toEqual([['Refunding part of a return', undefined]]);
  });

  it('shows a process’s scenario with its steps, under the process', () => {
    const html = show(partPathOf(REFUND, 'scenario', PARTIAL));
    expect(html).toContain('Refunding part of a return');
    for (const step of [
      'an order of two lines, one returned',
      'the agent refunds the return',
      'only the returned line is refunded',
    ])
      expect(html).toContain(step);
  });

  it('says which actors and processes invoke a behavior, actors first, each by name, and nothing of who may call it', () => {
    const html = show(ISSUE);
    expect(html).toMatch(/Invoked by<\/span> <span[^>]*>3</);
    for (const name of ['Support agent', 'Clerk', 'Refund a returned order'])
      expect(html).toContain(name);
    expect(html).not.toContain('Public');
    expect(html).not.toContain('Private');
  });
});

describe('the architecture', () => {
  const [refunds] = architectureOf(document).hexagons;
  const port = (id: string) =>
    refunds?.drivingPorts.find(({ behavior }) => behavior.id === id);

  it('reads a port’s actors from those who invoke it', () => {
    expect(port(ISSUE)).toMatchObject({
      actors: ['Support agent'],
      callerKnown: true,
    });
    // Close the day invokes it, but no actor does: its caller is known, its actors not.
    expect(port(COUNT)).toMatchObject({ actors: [], callerKnown: true });
  });
});
