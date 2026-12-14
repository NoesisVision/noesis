import { describe, expect, it } from 'bun:test';
import type {
  DesignDocumentInput,
  DesignedRelationInput,
} from '#backend/app/design-docs/design-doc.ts';
import type {
  BuildingBlockKind,
  Cardinality,
} from '#backend/app/system-model/system-model.ts';
import type { ArchitectureCheck } from '../src/features/design-docs/architecture-outline';
import {
  architectureTreeOf,
  checkPath,
  defaultArchitectureExpansion,
  needAtPortsPath,
} from '../src/features/design-docs/architecture-tree';
import {
  architectureOf as architectureOfDesign,
  inferredFlowOf as inferredFlowOfDesign,
} from '../src/features/design-docs/design-doc-architecture';
import { focusOf } from '../src/features/design-docs/ui/architecture/architecture-selection';
import { layoutArchitecture } from '../src/features/design-docs/ui/architecture/layout-architecture';
import {
  behaviorIdAt,
  blockIdAt,
  moduleOf,
} from '../src/shared/model/element-id';
import { shapeOf } from '../src/shared/ui/diagram-shapes';
import { qdocArchitectureFixture } from './fixtures/design-doc-architecture.fixture';

const agent = <const T>(value: T) => ({ value, author: 'agent' as const });

/*
 * A block or a behavior is written here with its slots beside it, as the
 * shorthand `slots`; `flat` moves them to the document's relations, where a
 * design keeps them, before the design is read.
 */
type Slot = string | { many: string };

const many = (type: string): Slot => ({ many: type });

const slotOf = (
  kind: 'has_state' | 'has_output',
  from: string,
  name: string,
  slot: Slot,
): DesignedRelationInput => {
  const [to, cardinality]: [string, Cardinality] =
    typeof slot === 'string' ? [slot, '1'] : [slot.many, '*'];
  return kind === 'has_state'
    ? { kind, from, name, to: agent(to), cardinality: agent(cardinality) }
    : {
        kind,
        from,
        name: 'result',
        to: agent(to),
        cardinality: agent(cardinality),
      };
};

const block = (
  address: string,
  type: BuildingBlockKind,
  uses: string[] = [],
) => ({
  id: `building_block|${address}`,
  type: agent(type),
  slots: uses.map((used, index) =>
    slotOf(
      'has_state',
      `building_block|${address}`,
      `p${index}`,
      `building_block|${used}`,
    ),
  ),
});

const behavior = (
  address: string,
  io: { input?: Slot[]; output?: Slot[] } = {},
) => {
  const id = `behavior|${address}`;
  const inputs = (io.input ?? []).map((slot, index): DesignedRelationInput => {
    const [to, cardinality]: [string, Cardinality] =
      typeof slot === 'string' ? [slot, '1'] : [slot.many, '*'];
    return {
      kind: 'has_input',
      from: id,
      name: `in${index}`,
      to: agent(to),
      cardinality: agent(cardinality),
      position: agent(index + 1),
    };
  });
  return {
    id,
    slots: [
      ...inputs,
      ...(io.output ?? []).map((slot) => slotOf('has_output', id, '', slot)),
    ],
  };
};

/** An actor invoking behaviors. */
const invoking = (
  actor: string,
  ...addresses: string[]
): DesignedRelationInput[] =>
  addresses.map((address) => ({
    kind: 'actor_invokes_behavior',
    from: `actor|${actor}`,
    to: `behavior|${address}`,
  }));

/** A manual process invoking behaviors, in no order. */
const processInvoking = (
  process: string,
  ...addresses: string[]
): DesignedRelationInput[] =>
  addresses.map((address) => ({
    kind: 'manual_process_invokes_behavior',
    from: `manual_process|${process}`,
    to: `behavior|${address}`,
  }));

/** The document with every shorthand `slots` moved to its relations. */
function flat(document: DesignDocumentInput): DesignDocumentInput {
  const moved: DesignedRelationInput[] = [];
  const strip = <Item extends object>(items: Item[] | undefined) =>
    items?.map((item) => {
      if (!('slots' in item)) return item;
      const { slots, ...rest } = item;
      moved.push(...(slots as DesignedRelationInput[]));
      return rest as Item;
    });
  const strippedIn = <Set extends { added?: object[]; modified?: object[] }>(
    set: Set | undefined,
  ) =>
    set && {
      ...set,
      added: strip(set.added),
      modified: strip(set.modified),
    };
  const buildingBlocks = strippedIn(document.buildingBlocks);
  const behaviors = strippedIn(document.behaviors);
  return {
    ...document,
    buildingBlocks,
    behaviors,
    relations: {
      ...document.relations,
      added: [...(document.relations?.added ?? []), ...moved],
    },
  } as DesignDocumentInput;
}

const architectureOf = (document: DesignDocumentInput) =>
  architectureOfDesign(flat(document));

const inferredFlowOf: typeof inferredFlowOfDesign = (
  document,
  outline,
  elementId,
) => inferredFlowOfDesign(flat(document), outline, elementId);

/** A design of two hexagons that keeps to the architecture. */
const clean = {
  id: '2026-01-01-orders',
  name: 'Orders',
  description: '',
  buildingBlocks: {
    added: [
      block('sales.orders.OrderService', 'application_service'),
      block('sales.orders.Order', 'aggregate', ['sales.orders.OrderLine']),
      block('sales.orders.OrderLine', 'value_object'),
      block('sales.orders.Orders', 'repository'),
      block('sales.billing.BillingService', 'application_service'),
      block('sales.billing.Invoice', 'aggregate'),
    ],
  },
  behaviors: {
    added: [
      behavior('sales.orders.OrderService.place', {
        input: [many('building_block|sales.orders.OrderLine')],
      }),
      behavior('sales.orders.Orders.save', {
        input: ['building_block|sales.orders.Order'],
      }),
      behavior('sales.billing.BillingService.bill', {
        output: ['building_block|sales.billing.Invoice'],
      }),
    ],
  },
  relations: {
    added: [
      ...invoking('Customer', 'sales.orders.OrderService.place'),
      ...invoking('Clerk', 'sales.billing.BillingService.bill'),
    ],
  },
} satisfies DesignDocumentInput;

const checkOf = (document: DesignDocumentInput, id: string) =>
  architectureOf(document).checks.find((check) => check.id === id);

const levelsOf = (checks: ArchitectureCheck[]) =>
  Object.fromEntries(checks.map(({ id, level }) => [id, level]));

describe('architectureOf', () => {
  const outline = architectureOf(clean);
  const [orders, billing] = outline.hexagons;

  it('draws a hexagon for each module that holds building blocks', () => {
    expect(outline.hexagons.map(({ module }) => module)).toEqual([
      { id: moduleOf('module|sales.orders'), name: 'orders' },
      { id: moduleOf('module|sales.billing'), name: 'billing' },
    ]);
  });

  it('places each building block in the ring its type puts it in', () => {
    expect(orders?.applicationServices.map(({ name }) => name)).toEqual([
      'OrderService',
    ]);
    expect(orders?.domainCore.map(({ name }) => name)).toEqual([
      'Order',
      'OrderLine',
    ]);
    expect(orders?.drivenPorts.map(({ name }) => name)).toEqual(['Orders']);
  });

  it('makes a behavior of an application service a driving port, its actors those who invoke it', () => {
    expect(orders?.drivingPorts).toEqual([
      expect.objectContaining({
        behavior: expect.objectContaining({ name: 'place' }),
        service: blockIdAt('sales.orders.OrderService'),
        actors: ['Customer'],
        callerKnown: true,
      }),
    ]);
  });

  it('reads a type through a collection', () => {
    expect(orders?.drivingPorts[0]?.behavior.uses).toEqual([
      blockIdAt('sales.orders.OrderLine'),
    ]);
  });

  it('counts a block’s own behaviors in what it uses', () => {
    const repository = orders?.drivenPorts[0];
    expect(repository?.uses).toEqual([blockIdAt('sales.orders.Order')]);
  });

  it('passes every check on a design that keeps to the architecture', () => {
    expect(levelsOf(outline.checks)).toEqual({
      'domain-depends-on-no-port': 'pass',
      'only-application-services-are-public': 'pass',
      'type-in-no-contract': 'pass',
      'caller-unknown': 'pass',
    });
  });

  it('lists what a pass looked at', () => {
    expect(checkOf(clean, 'domain-depends-on-no-port')?.elementIds).toEqual([
      blockIdAt('sales.orders.Order'),
      blockIdAt('sales.orders.OrderLine'),
      blockIdAt('sales.billing.Invoice'),
    ]);
  });

  it('places nothing it cannot: every type here is set', () => {
    expect(outline.unplaced).toEqual([]);
    expect(billing?.drivenPorts).toEqual([]);
  });
});

describe('the checks', () => {
  it('warn when a domain block uses a port', () => {
    const check = checkOf(
      {
        ...clean,
        buildingBlocks: {
          added: [
            ...clean.buildingBlocks.added,
            block('sales.orders.Pricing', 'domain_service', [
              'sales.orders.Orders',
            ]),
          ],
        },
      },
      'domain-depends-on-no-port',
    );
    expect(check).toMatchObject({
      level: 'warning',
      elementIds: [
        'building_block|sales.orders.Pricing',
        'building_block|sales.orders.Orders',
      ],
    });
    expect(check?.text).toStartWith('Pricing uses Orders');
  });

  it('warn when another module calls a block other than an application service', () => {
    const check = checkOf(
      {
        ...clean,
        behaviors: {
          added: [
            ...clean.behaviors.added,
            behavior('sales.orders.Order.cancel'),
          ],
        },
        relations: {
          added: [
            ...clean.relations.added,
            {
              kind: 'behavior_invokes_behavior',
              from: 'behavior|sales.billing.BillingService.bill',
              to: 'behavior|sales.orders.Order.cancel',
              order: agent(1),
            },
          ],
        },
      },
      'only-application-services-are-public',
    );
    expect(check).toMatchObject({
      level: 'warning',
      elementIds: ['behavior|sales.orders.Order.cancel'],
    });
  });

  it('warn about a type nothing uses', () => {
    const check = checkOf(
      {
        ...clean,
        buildingBlocks: {
          added: [
            ...clean.buildingBlocks.added,
            block('sales.orders.Discount', 'value_object'),
          ],
        },
      },
      'type-in-no-contract',
    );
    expect(check).toMatchObject({
      level: 'warning',
      elementIds: ['building_block|sales.orders.Discount'],
    });
  });

  it('note a driving port no actor and no manual process invokes as called by another subsystem', () => {
    const check = checkOf(
      {
        ...clean,
        relations: {
          added: clean.relations.added.filter(
            (relation) =>
              relation.to !== 'behavior|sales.billing.BillingService.bill',
          ),
        },
      },
      'caller-unknown',
    );
    expect(check).toMatchObject({
      level: 'note',
      elementIds: ['behavior|sales.billing.BillingService.bill'],
    });
    expect(check?.text).toStartWith(
      'bill is invoked by no actor and no manual process',
    );
    expect(checkOf(clean, 'caller-unknown')?.text).toBe(
      'Every driving port is invoked by an actor or a manual process.',
    );
  });

  it('know the caller of a driving port only a manual process invokes, though it names no actor', () => {
    const document = {
      ...clean,
      relations: {
        added: [
          ...invoking('Customer', 'sales.orders.OrderService.place'),
          ...processInvoking(
            'Bill an order',
            'sales.billing.BillingService.bill',
          ),
        ],
      },
    };
    expect(checkOf(document, 'caller-unknown')?.level).toBe('pass');
    const [, billing] = architectureOf(document).hexagons;
    expect(billing?.drivingPorts).toEqual([
      expect.objectContaining({ actors: [], callerKnown: true }),
    ]);
  });

  it('warn when an actor calls a block other than an application service', () => {
    const check = checkOf(
      {
        ...clean,
        behaviors: {
          added: [
            ...clean.behaviors.added,
            behavior('sales.orders.Order.cancel'),
          ],
        },
        relations: {
          added: [
            ...clean.relations.added,
            ...invoking('Customer', 'sales.orders.Order.cancel'),
          ],
        },
      },
      'only-application-services-are-public',
    );
    expect(check).toMatchObject({
      level: 'warning',
      elementIds: ['behavior|sales.orders.Order.cancel'],
    });
    expect(check?.text).toContain('called by an actor, a manual process');
  });
});

describe('an element the design leaves the type of alone', () => {
  const outline = architectureOf({
    ...clean,
    buildingBlocks: {
      added: clean.buildingBlocks.added,
      modified: [{ id: 'building_block|sales.orders.Customer' }],
    },
  });

  it('is listed as unplaced rather than guessed into a ring', () => {
    expect(outline.unplaced.map(({ name }) => name)).toEqual(['Customer']);
    expect(
      outline.hexagons.flatMap(({ domainCore }) => domainCore),
    ).not.toContainEqual(expect.objectContaining({ name: 'Customer' }));
  });

  it('does not take a behavior on it a process calls for the core exposed', () => {
    const withPublic = architectureOf({
      ...clean,
      buildingBlocks: {
        added: clean.buildingBlocks.added,
        modified: [{ id: 'building_block|sales.crm.CustomerService' }],
      },
      behaviors: {
        added: [
          ...clean.behaviors.added,
          behavior('sales.crm.CustomerService.refund'),
        ],
      },
      relations: {
        added: [
          ...clean.relations.added,
          ...processInvoking('Refund', 'sales.crm.CustomerService.refund'),
        ],
      },
    });
    expect(
      withPublic.checks.find(
        ({ id }) => id === 'only-application-services-are-public',
      )?.level,
    ).toBe('pass');
    // And no hexagon is drawn for a module nothing is placed in.
    expect(withPublic.hexagons.map(({ module }) => module.name)).toEqual([
      'orders',
      'billing',
    ]);
  });
});

describe('a behavior whose building block the design leaves out', () => {
  const outline = architectureOf({
    ...clean,
    buildingBlocks: {
      added: [
        ...clean.buildingBlocks.added,
        block('sales.orders.Discount', 'value_object'),
      ],
    },
    behaviors: {
      added: clean.behaviors.added,
      modified: [
        behavior('sales.orders.Basket.applyDiscount', {
          input: ['building_block|sales.orders.Discount'],
        }),
      ],
    },
  });

  it('is listed as unplaced', () => {
    expect(outline.unplaced.map(({ name }) => name)).toEqual(['applyDiscount']);
  });

  it('still counts for the types it uses', () => {
    expect(
      outline.checks.find(({ id }) => id === 'type-in-no-contract')?.level,
    ).toBe('pass');
  });
});

describe('a data transfer object', () => {
  const outline = architectureOf({
    ...clean,
    buildingBlocks: {
      added: [
        ...clean.buildingBlocks.added,
        block('sales.orders.OrderSummary', 'dto'),
      ],
    },
  });

  it('is placed in the domain core, after the messages', () => {
    expect(
      outline.hexagons[0]?.domainCore.map(({ name, pattern }) => [
        name,
        pattern,
      ]),
    ).toEqual([
      ['Order', 'aggregate'],
      ['OrderLine', 'value_object'],
      ['OrderSummary', 'dto'],
    ]);
  });

  it('counts among the types a contract should use', () => {
    expect(
      outline.checks.find(({ id }) => id === 'type-in-no-contract')?.elementIds,
    ).toEqual([blockIdAt('sales.orders.OrderSummary')]);
  });

  it('is drawn bevelled, as the other values the domain passes around', () => {
    expect(shapeOf('building_block', 'dto')).toBe('bevel');
  });
});

describe('the qdoc design', () => {
  const outline = architectureOf(qdocArchitectureFixture);
  const check = (id: string) => outline.checks.find((c) => c.id === id);

  it('finds the warning, the note and the passes the plan names', () => {
    expect(outline.checks.map(({ id, level }) => [id, level])).toEqual([
      ['type-in-no-contract', 'warning'],
      ['caller-unknown', 'note'],
      ['domain-depends-on-no-port', 'pass'],
      ['only-application-services-are-public', 'pass'],
    ]);
  });

  it('places the messages in the domain core, after the values', () => {
    const core = outline.hexagons.flatMap(({ domainCore }) => domainCore);
    expect(
      core
        .filter(({ pattern }) => ['command', 'event'].includes(pattern ?? ''))
        .map(({ name, pattern }) => [name, pattern]),
    ).toEqual([
      ['CreateQDoc', 'command'],
      ['QDocCreated', 'event'],
      ['NotifyUsers', 'command'],
    ]);
  });

  it('counts the messages among the types a contract should use', () => {
    expect(check('type-in-no-contract')?.text).not.toContain('CreateQDoc');
    expect(checkOf(clean, 'type-in-no-contract')?.text).toBe(
      'Every aggregate, entity, value object, DTO and message is used by a property, an input or an output.',
    );
  });

  it('finds NewQDocNotification in no contract', () => {
    expect(check('type-in-no-contract')?.elementIds).toEqual([
      blockIdAt('qdocmanagement.preparation.NewQDocNotification'),
    ]);
  });

  it('finds notifyUsers called by another subsystem', () => {
    expect(check('caller-unknown')?.elementIds).toEqual([
      behaviorIdAt(
        'qdocmanagement.notifications.NotificationService.notifyUsers',
      ),
    ]);
  });

  it('finds each need at the ports whose rules answer it, and one at none', () => {
    expect(
      outline.needsAtPorts.map(({ need, ports }) => [need.id, ports]),
    ).toEqual([
      [
        'start-a-qdoc',
        [
          behaviorIdAt(
            'qdocmanagement.preparation.QDocCreationService.createQDoc',
          ),
        ],
      ],
      [
        'know-about-new-qdocs',
        [
          behaviorIdAt(
            'qdocmanagement.preparation.QDocCreationService.createQDoc',
          ),
          behaviorIdAt(
            'qdocmanagement.notifications.NotificationService.notifyUsers',
          ),
        ],
      ],
      ['ready-to-write', []],
    ]);
  });

  it('infers that the number QDoc.create takes is the one the generator gives', () => {
    expect(
      inferredFlowOf(
        qdocArchitectureFixture,
        outline,
        'behavior|qdocmanagement.preparation.QDoc.create',
      ),
    ).toContainEqual({
      direction: 'takes',
      type: blockIdAt('qdocmanagement.preparation.DocumentNumber'),
      other: {
        id: behaviorIdAt(
          'qdocmanagement.preparation.DocumentNumberGenerator.next',
        ),
        name: 'next',
        owner: 'DocumentNumberGenerator',
      },
      typeMatchOnly: false,
    });
  });
});

describe('an inferred flow', () => {
  it('is a type match only when a behavior of another hexagon that is no driving port would take it', () => {
    const document = {
      ...clean,
      behaviors: {
        added: [
          ...clean.behaviors.added,
          behavior('sales.orders.Order.invoice', {
            input: ['building_block|sales.billing.Invoice'],
          }),
        ],
      },
    } satisfies DesignDocumentInput;
    expect(
      inferredFlowOf(
        document,
        architectureOf(document),
        'behavior|sales.billing.BillingService.bill',
      ),
    ).toEqual([
      {
        direction: 'gives',
        type: blockIdAt('sales.billing.Invoice'),
        other: {
          id: behaviorIdAt('sales.orders.Order.invoice'),
          name: 'invoice',
          owner: 'Order',
        },
        typeMatchOnly: true,
      },
    ]);
  });
});

describe('architectureTreeOf', () => {
  const outline = architectureOf(qdocArchitectureFixture);
  const nodes = architectureTreeOf(outline, new Set(['start-a-qdoc']));
  const byPath = new Map(nodes.map((node) => [node.path, node]));
  const unused = outline.checks[0];

  it('lists the checks, then the needs at the ports', () => {
    expect(
      nodes.filter(({ depth }) => depth === 0).map(({ name }) => name),
    ).toEqual(['Checks', 'Needs at the ports']);
  });

  it('puts each element a check concerns under it, by its element id', () => {
    const rows = nodes.filter(
      ({ parentPath }) =>
        unused !== undefined && parentPath === checkPath(unused),
    );
    expect(rows).toEqual([
      expect.objectContaining({
        name: 'NewQDocNotification',
        elementId:
          'building_block|qdocmanagement.preparation.NewQDocNotification',
        kind: 'building_block',
        patternLabel: 'Value Object',
      }),
    ]);
  });

  it('marks a check with its level, searchable by the word', () => {
    expect(unused && byPath.get(checkPath(unused))).toMatchObject({
      kind: 'check',
      pattern: 'warning',
      patternLabel: 'Warning',
    });
  });

  it('opens the checks that found something and every need, and leaves the passes shut', () => {
    const open = defaultArchitectureExpansion(outline);
    expect(open.has(checkPath(outline.checks[0]!))).toBe(true);
    expect(open.has(checkPath(outline.checks.at(-1)!))).toBe(false);
    expect(open.has(needAtPortsPath('ready-to-write'))).toBe(true);
  });
});

describe('a behavior off an application service that a process calls', () => {
  const CANCEL = 'behavior|sales.orders.Order.cancel';
  const document = {
    ...clean,
    behaviors: {
      added: [...clean.behaviors.added, behavior('sales.orders.Order.cancel')],
    },
    relations: {
      added: [
        ...clean.relations.added,
        ...processInvoking('Cancel an order', 'sales.orders.Order.cancel'),
      ],
    },
  };
  const outline = architectureOf(document);
  const exposing = outline.checks.find(
    ({ id }) => id === 'only-application-services-are-public',
  )!;

  it('is a row that says what the design does to it', () => {
    const row = architectureTreeOf(outline, new Set()).find(
      ({ path }) => path === `${checkPath(exposing)}/${CANCEL}`,
    );
    expect(row).toMatchObject({ change: 'added', pattern: null });
  });

  it('is found on its building block’s card', () => {
    const { nodes } = layoutArchitecture(outline.hexagons);
    const order = 'building_block|sales.orders.Order';
    expect([
      ...focusOf({ kind: 'check', check: exposing }, nodes).related,
    ]).toEqual([order]);
    expect([
      ...focusOf({ kind: 'element', id: CANCEL }, nodes).selected,
    ]).toEqual([order]);
  });
});

describe('a block whose behaviors share a type', () => {
  it('is told each inferred flow once', () => {
    const document = {
      ...clean,
      behaviors: {
        added: [
          ...clean.behaviors.added,
          behavior('sales.orders.Orders.find', {
            output: ['building_block|sales.orders.Order'],
          }),
          behavior('sales.orders.Orders.all', {
            output: [many('building_block|sales.orders.Order')],
          }),
          behavior('sales.orders.OrderService.ship', {
            input: ['building_block|sales.orders.Order'],
          }),
        ],
      },
    };
    const flows = inferredFlowOf(
      document,
      architectureOf(document),
      'building_block|sales.orders.Orders',
    );
    expect(flows.filter(({ other }) => other.name === 'ship')).toHaveLength(1);
  });
});
