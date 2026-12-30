import { describe, expect, it } from 'bun:test';
import {
  requirementPathOf,
  requirementsOf,
  requirementsTreeOf,
} from '../src/features/design-docs/design-doc-requirements';
import { requirementsFixture } from './fixtures/design-doc-requirements.fixture';

const outline = requirementsOf(requirementsFixture);
const ruleNamed = (name: string) =>
  outline.rules.find((rule) => rule.name === name);

describe('requirementsOf', () => {
  it('lists each problem with the decisions that solve it, a decision under each it solves', () => {
    expect(
      outline.problems.map(({ name, decisions }) => [
        name,
        decisions.map((decision) => decision.name),
      ]),
    ).toEqual([
      ['Only whole orders are refunded', ['Refund by line']],
      ['Refunds are not seen', ['Refund by line']],
      ['No record of refunds', []],
    ]);
  });

  it('sets apart the decisions that solve no problem of the design', () => {
    expect(outline.otherDecisions.map(({ name }) => name)).toEqual([
      'Refund in one currency',
    ]);
  });

  it('lists the added problems no decision solves', () => {
    expect(outline.unsolvedProblems.map(({ name }) => name)).toEqual([
      'No record of refunds',
    ]);
  });

  it('counts no problem it only changes or removes as unsolved, and keeps a removed one by its name', () => {
    const { problems, unsolvedProblems } = requirementsOf({
      ...requirementsFixture,
      problems: {
        modified: [{ id: 'problem|Slow', definition: { value: 'Days.' } }],
        removed: ['problem|Gone'],
      },
    });
    expect(problems.map(({ name, change }) => [name, change])).toEqual([
      ['Slow', 'modified'],
      ['Gone', 'removed'],
    ]);
    expect(unsolvedProblems).toEqual([]);
  });

  it('names a decision of the model that solves a problem of the design', () => {
    const { problems } = requirementsOf({
      ...requirementsFixture,
      decisions: {},
    });
    expect(problems[0]?.decisions).toEqual([
      {
        id: 'decision|Refund by line',
        name: 'Refund by line',
        change: 'unchanged',
        written: null,
      },
    ]);
  });

  it('lists every rule once, in the order of the model view', () => {
    expect(outline.rules.map(({ name }) => name)).toEqual([
      'Paid orders are final',
      'Order total counts refunds',
      'Only paid orders are refundable',
      'Refund never exceeds paid amount',
      'A refund is issued within a second',
    ]);
  });

  it('reads a rule no behavior of the design governs on its module, the module being its element and its subsystem', () => {
    const rule = ruleNamed('A refund is issued within a second');
    expect(rule?.element).toEqual({
      id: 'module|sales.refunds',
      name: 'refunds',
      kind: 'module',
    });
    expect(rule?.module).toEqual({
      id: 'module|sales.refunds',
      name: 'refunds',
    });
  });

  it('places a rule in the module of the behavior that governs it', () => {
    const rule = ruleNamed('Only paid orders are refundable');
    expect(rule?.element).toEqual({
      id: 'behavior|sales.refunds.Refund.issue',
      name: 'issue',
      kind: 'behavior',
    });
    expect(rule?.module.name).toBe('refunds');
  });

  it('keeps a removed rule by its name, on the behavior that governed it', () => {
    const rule = ruleNamed('Paid orders are final');
    expect(rule?.change).toBe('removed');
    expect(rule?.rule).toBeNull();
    expect(rule?.element.name).toBe('pay');
  });

  it('names an element and its module the document only implies', () => {
    const rule = ruleNamed('Order total counts refunds');
    expect(rule?.change).toBe('modified');
    expect(rule?.element.name).toBe('total');
    expect(rule?.module).toEqual({ id: 'module|sales.orders', name: 'orders' });
  });

  it('counts what the design states and its gaps: no removed rule, and no modified one as without verification', () => {
    expect(outline.summary).toEqual({
      problems: 3,
      decisions: 2,
      rules: 4,
      unsolvedProblems: 1,
      rulesWithoutVerification: 1,
    });
  });
});

describe('requirementPathOf', () => {
  it('finds a problem, a decision under the first problem it solves, and one that solves none', () => {
    const pathOf = (id: string) => requirementPathOf(requirementsFixture, id);
    expect(pathOf('problem|Refunds are not seen')).toBe(
      'problem:problem|Refunds are not seen',
    );
    expect(pathOf('decision|Refund by line')).toBe(
      'problem:problem|Only whole orders are refunded/decision:decision|Refund by line',
    );
    expect(pathOf('decision|Refund in one currency')).toBe(
      'decisions/decision:decision|Refund in one currency',
    );
    expect(pathOf('problem|Gone')).toBeNull();
  });
});

describe('requirementsTreeOf', () => {
  const tree = requirementsTreeOf(outline);
  const childrenOf = (path: string) =>
    tree.filter((node) => node.parentPath === path).map(({ name }) => name);

  it('roots each problem, then the other decisions, the rules and the unsolved problems', () => {
    expect(
      tree.filter((node) => node.parentPath === null).map(({ name }) => name),
    ).toEqual([
      'Only whole orders are refunded',
      'Refunds are not seen',
      'No record of refunds',
      'Other decisions',
      'Rules',
      'Unsolved problems',
    ]);
  });

  it('hangs each decision under the problems it solves, and the rules together', () => {
    expect(
      childrenOf('problem:problem|Only whole orders are refunded'),
    ).toEqual(['Refund by line']);
    expect(childrenOf('decisions')).toEqual(['Refund in one currency']);
    expect(childrenOf('rules')).toHaveLength(5);
    expect(childrenOf('unsolved')).toEqual(['No record of refunds']);
  });

  it('gives every row a path of its own', () => {
    expect(new Set(tree.map(({ path }) => path)).size).toBe(tree.length);
  });

  it('has no group of other decisions when every decision solves a problem', () => {
    expect(
      requirementsTreeOf({ ...outline, otherDecisions: [] }).map(
        ({ name }) => name,
      ),
    ).not.toContain('Other decisions');
  });
});
