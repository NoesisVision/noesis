import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';

const agent = <const T>(value: T) => ({ value, author: 'agent' as const });

const ISSUE = 'behavior|sales.refunds.Refund.issue';
const NOT_EXCEEDING = 'rule|sales.refunds.Refund never exceeds paid amount';
const PAID_ONLY = 'rule|sales.refunds.Only paid orders are refundable';
const COUNTS_REFUNDS = 'rule|sales.orders.Order total counts refunds';
const WHOLE_ORDERS = 'problem|Only whole orders are refunded';
const UNSEEN = 'problem|Refunds are not seen';
const NO_RECORD = 'problem|No record of refunds';
const BY_LINE = 'decision|Refund by line';
const ONE_CURRENCY = 'decision|Refund in one currency';
const FINAL = 'rule|sales.orders.Paid orders are final';

export const requirementsFixture = {
  id: '2026-01-01-partial-refunds',
  name: 'Partial refunds',
  description: 'Refund single order lines.',
  problems: {
    added: [
      {
        id: WHOLE_ORDERS,
        name: agent('Only whole orders are refunded'),
        stakeholder: agent('Support agents'),
        definition: agent('One line cannot be given back.'),
      },
      {
        id: UNSEEN,
        name: agent('Refunds are not seen'),
        stakeholder: agent('Customers'),
        definition: agent('An order does not say what it gave back.'),
      },
      {
        id: NO_RECORD,
        name: agent('No record of refunds'),
        stakeholder: agent('Finance'),
        definition: agent('Finance cannot audit refunds.'),
      },
    ],
  },
  decisions: {
    added: [
      {
        id: BY_LINE,
        name: agent('Refund by line'),
        circumstances: agent('Most returns are of a single line.'),
        options: agent([
          { name: 'By line', description: 'Fits returns.' },
          { name: 'By order', description: 'Simple.' },
        ]),
        choice: agent({ option: 'By line', rationale: 'Less waiting.' }),
      },
      {
        id: ONE_CURRENCY,
        name: agent('Refund in one currency'),
        circumstances: agent('Orders are paid in one currency.'),
        options: agent([{ name: 'One', description: 'Simple.' }]),
        choice: agent({ option: 'One', rationale: 'No conversion.' }),
      },
    ],
  },
  modules: {
    added: [
      { id: 'module|sales.refunds', definition: agent('Giving money back.') },
    ],
  },
  buildingBlocks: {
    added: [
      {
        id: 'building_block|sales.refunds.Refund',
        type: agent('aggregate'),
        definition: agent('A refund of one or more lines of an order.'),
      },
    ],
  },
  behaviors: {
    added: [
      {
        id: ISSUE,
        definition: agent('How a refund is issued.'),
      },
    ],
  },
  rules: {
    added: [
      {
        id: 'rule|sales.refunds.A refund is issued within a second',
        name: agent('A refund is issued within a second'),
        kind: agent('configuration'),
        description: agent('Issuing a refund answers within a second.'),
      },
      {
        id: NOT_EXCEEDING,
        name: agent('Refund never exceeds paid amount'),
        kind: agent('validation'),
        description: agent('A refund gives back at most what was paid.'),
        rationale: agent('Support never pays out more than came in.'),
      },
      {
        id: PAID_ONLY,
        name: agent('Only paid orders are refundable'),
        kind: agent('state_change'),
        description: agent('A refund is issued against a paid order.'),
      },
    ],
    modified: [
      {
        id: COUNTS_REFUNDS,
        description: agent('An order total subtracts what was refunded.'),
      },
    ],
    removed: [FINAL],
  },
  scenarios: {
    added: [
      {
        id: `scenario|sales.refunds.Refund never exceeds paid amount.Refunding more than was paid`,
        name: agent('Refunding more than was paid'),
        steps: agent([
          { kind: 'given', text: 'an order paid 100' },
          { kind: 'when', text: 'support refunds 120' },
          { kind: 'then', text: 'the refund is refused' },
        ]),
      },
      {
        id: `scenario|sales.refunds.Only paid orders are refundable.Refunding an unpaid order`,
        name: agent('Refunding an unpaid order'),
        steps: agent([
          { kind: 'given', text: 'an order not yet paid' },
          { kind: 'when', text: 'support refunds a line' },
          { kind: 'then', text: 'the refund is refused' },
        ]),
      },
    ],
  },
  relations: {
    added: [
      { kind: 'behavior_governs_rule', from: ISSUE, to: NOT_EXCEEDING },
      { kind: 'behavior_governs_rule', from: ISSUE, to: PAID_ONLY },
      {
        kind: 'behavior_governs_rule',
        from: 'behavior|sales.orders.Order.total',
        to: COUNTS_REFUNDS,
      },
      { kind: 'decision_solves_problem', from: BY_LINE, to: WHOLE_ORDERS },
      { kind: 'decision_solves_problem', from: BY_LINE, to: UNSEEN },
    ],
    removed: [
      {
        kind: 'behavior_governs_rule',
        from: 'behavior|sales.orders.Order.pay',
        to: FINAL,
      },
    ],
  },
} satisfies DesignDocumentInput;
