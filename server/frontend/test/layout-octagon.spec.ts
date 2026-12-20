import { describe, expect, it } from 'bun:test';
import type { Hexagon } from '../src/features/design-docs/architecture-outline';
import { architectureOf } from '../src/features/design-docs/design-doc-architecture';
import {
  adapterInId,
  adapterOutId,
  callerId,
  hexagonId,
  type LaidOutNode,
} from '../src/features/design-docs/ui/architecture/layout-architecture';
import { layoutOctagon } from '../src/features/design-docs/ui/architecture/layout-octagon';
import { qdocArchitectureFixture } from './fixtures/design-doc-architecture.fixture';

const outline = architectureOf(qdocArchitectureFixture);
const layout = layoutOctagon(outline.hexagons);
const byId = new Map(layout.nodes.map((node) => [node.id, node]));
const node = (id: string): LaidOutNode => {
  const found = byId.get(id);
  if (found === undefined) throw new Error(`no node ${id}`);
  return found;
};
const contains = (outer: LaidOutNode, inner: LaidOutNode) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;
const overlaps = (a: LaidOutNode, b: LaidOutNode) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;
const block = (id: string, pattern: string) => ({
  id,
  name: id.slice(id.lastIndexOf('.') + 1),
  pattern,
  change: 'unchanged',
  uses: [],
  rules: [],
});
const centreX = ({ x, width }: LaidOutNode) => x + width / 2;

const PREPARATION = 'module|qdocmanagement.preparation';
const CREATE =
  'behavior|qdocmanagement.preparation.QDocCreationService.createQDoc';
const SERVICE = 'building_block|qdocmanagement.preparation.QDocCreationService';
const REPOSITORY = 'building_block|qdocmanagement.preparation.QDocRepository';
const QDOC = 'building_block|qdocmanagement.preparation.QDoc';
const NOTIFY =
  'behavior|qdocmanagement.notifications.NotificationService.notifyUsers';

describe('layoutOctagon', () => {
  it('is the same every time for the same design', () => {
    expect(layoutOctagon(outline.hexagons)).toEqual(layout);
  });

  it('draws the module, the application and the domain core as octagons, one inside the other, centred', () => {
    const module = node(hexagonId(PREPARATION));
    const application = node(`application:${PREPARATION}`);
    const core = node(`core:${PREPARATION}`);
    for (const frame of [module, application, core])
      expect(frame.cut).toBeGreaterThan(0);
    expect(contains(module, application)).toBe(true);
    expect(contains(application, core)).toBe(true);
    expect(centreX(application)).toBe(centreX(module));
    expect(centreX(core)).toBe(centreX(module));
  });

  it('puts driving ports left of the application, driven ports right of it, and the service above the core', () => {
    const application = node(`application:${PREPARATION}`);
    expect(node(CREATE).x + node(CREATE).width).toBeLessThan(application.x);
    expect(node(REPOSITORY).x).toBeGreaterThan(
      application.x + application.width,
    );
    expect(contains(application, node(SERVICE))).toBe(true);
    expect(node(SERVICE).y).toBeLessThan(node(QDOC).y);
    expect(contains(node(`core:${PREPARATION}`), node(QDOC))).toBe(true);
  });

  it('keeps the adapters outside the module, on a level with their ports', () => {
    const module = node(hexagonId(PREPARATION));
    for (const [adapter, port] of [
      [adapterInId(CREATE), CREATE],
      [adapterOutId(REPOSITORY), REPOSITORY],
    ] as const) {
      expect(overlaps(module, node(adapter))).toBe(false);
      expect(node(adapter).y + node(adapter).height / 2).toBe(
        node(port).y + node(port).height / 2,
      );
    }
  });

  it('titles the domain core’s groups by kind, with no card on another', () => {
    expect(
      node(`core:${PREPARATION}`).captions?.map(({ text }) => text),
    ).toContain('Aggregates');
    const cards = layout.nodes.filter(({ element }) => element !== null);
    for (const [index, card] of cards.entries())
      for (const other of cards.slice(index + 1))
        expect(overlaps(card, other)).toBe(false);
  });

  it('joins no port to the application service, and runs each actor’s line in a lane of its own', () => {
    expect(
      layout.edges.some(
        ({ source, target }) =>
          [source, target].includes(SERVICE) ||
          (source === CREATE && target === SERVICE),
      ),
    ).toBe(false);
    const drives = layout.edges.filter(({ kind }) => kind === 'drives');
    expect(drives.length).toBeGreaterThan(0);
    const lanes = drives.map(({ lane }) => lane?.x);
    expect(new Set(lanes).size).toBe(drives.length);
    for (const { lane, target } of drives)
      expect(lane?.to.x).toBeLessThan(node(target).x);
  });

  it('draws an unknown caller for a port that names no actor', () => {
    expect(node(callerId(NOTIFY))).toMatchObject({
      kind: 'caller',
      label: 'Another subsystem',
    });
  });

  it('joins each actor to its port’s in adapter, the adapter to the port, and an out adapter to its driven port', () => {
    expect(
      layout.edges.map(({ source, target, kind }) => [source, target, kind]),
    ).toEqual(
      expect.arrayContaining([
        [`actor:${PREPARATION}:Quality manager`, adapterInId(CREATE), 'drives'],
        [adapterInId(CREATE), CREATE, 'adapts'],
        [REPOSITORY, adapterOutId(REPOSITORY), 'implements'],
        [callerId(NOTIFY), adapterInId(NOTIFY), 'drives'],
      ]),
    );
  });

  it('chooses the module for its frame, and the card itself for the rest', () => {
    expect(node(hexagonId(PREPARATION)).selects).toBe(PREPARATION);
    expect(node(adapterInId(CREATE)).selects).toBe(adapterInId(CREATE));
  });

  it('draws no application ring for a module with nothing in it', () => {
    const time = {
      module: { id: 'module|time', name: 'Time' },
      drivingPorts: [],
      applicationServices: [],
      domainCore: [],
      drivenPorts: [block('building_block|time.Clock', 'provider')],
      exposed: [],
    } as unknown as Hexagon;
    const drawn = layoutOctagon([time]);
    expect(drawn.nodes.map(({ kind }) => kind)).not.toContain('application');
    expect(drawn.nodes.map(({ kind }) => kind)).not.toContain('domainCore');
  });

  it('keeps the same gap between the octagons when a module has no ports', () => {
    const prices = {
      module: { id: 'module|prices', name: 'PriceChanges' },
      drivingPorts: [],
      applicationServices: [],
      domainCore: [
        block('building_block|prices.Allow', 'domain_service'),
        block('building_block|prices.Policy', 'factory'),
      ],
      drivenPorts: [],
      exposed: [],
    } as unknown as Hexagon;
    const drawn = layoutOctagon([prices]);
    const frame = (kind: string) => {
      const found = drawn.nodes.find((each) => each.kind === kind);
      if (found === undefined) throw new Error(`no ${kind}`);
      return found;
    };
    const gaps = (outer: LaidOutNode, inner: LaidOutNode) => ({
      left: inner.x - outer.x,
      right: outer.x + outer.width - (inner.x + inner.width),
      bottom: outer.y + outer.height - (inner.y + inner.height),
    });
    const module = frame('hexagon');
    const application = frame('application');
    const core = frame('domainCore');
    const outer = gaps(module, application);
    const middle = gaps(application, core);
    for (const gap of [outer, middle]) {
      expect(gap.left).toBe(gap.right);
      expect(gap.bottom).toBe(gap.left);
    }
    expect(outer.left).toBe(middle.left);
    expect(module.cut).toBeGreaterThan(application.cut ?? 0);
    expect(application.cut).toBeGreaterThan(core.cut ?? 0);
  });

  it('draws nothing for a design with no hexagon', () => {
    expect(layoutOctagon([])).toEqual({
      nodes: [],
      edges: [],
      width: 0,
      height: 0,
    });
  });
});
