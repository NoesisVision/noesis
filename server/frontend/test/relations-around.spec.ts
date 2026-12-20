import { describe, expect, it } from 'bun:test';
import {
  callingBehaviorsOf,
  firstRelationOf,
  relationKindsOf,
  relationsAround,
} from '../src/features/system-model/relations-around';
import type {
  Exploration,
  ExploredElement,
} from '../src/features/system-model/system-model-exploration';

const block = (
  name: string,
  pattern: ExploredElement['pattern'],
): ExploredElement => ({
  id: `building_block|shop.${name}`,
  kind: 'building_block',
  name,
  pattern,
  container: null,
});

const service = block('OrderService', 'application_service');
const order = block('Order', 'aggregate');
const line = block('OrderLine', 'entity');
const money = block('Money', 'value_object');
const repository = block('Orders', 'repository');
const place: ExploredElement = {
  id: 'behavior|shop.OrderService.Place',
  kind: 'behavior',
  name: 'Place',
  pattern: null,
  container: service.id,
};
const save: ExploredElement = {
  id: 'behavior|shop.Orders.Save',
  kind: 'behavior',
  name: 'Save',
  pattern: null,
  container: repository.id,
};
const elements = new Map(
  [service, order, line, money, repository, place, save].map((each) => [
    each.id,
    each,
  ]),
);
const exploration = {
  elements: [...elements.values()],
  edges: {
    state: [
      [order.id, line.id],
      [line.id, money.id],
    ],
    input: [],
    output: [],
    extends: [],
    invokes: [[place.id, save.id]],
    actorInvokes: [],
    provides: [],
    dependsOn: [
      [service.id, order.id],
      [repository.id, order.id],
      [order.id, repository.id],
    ],
  },
  cardinalities: new Map(),
  slots: { of: new Map(), behaviors: new Map() },
} as unknown as Exploration;

const columnsOf = (around: ReturnType<typeof relationsAround>) =>
  Object.fromEntries(
    around.elements.map(({ element, column }) => [element.name, column]),
  );

describe('what relates to an element and what it relates to', () => {
  it('draws one relation, what points at the element on the left and what it points at on the right', () => {
    expect(
      columnsOf(
        relationsAround(
          exploration,
          elements,
          order.id,
          'dependsOn',
          new Set(),
        ),
      ),
    ).toEqual({ Order: 0, OrderService: -1, Orders: -1 });
    const state = relationsAround(
      exploration,
      elements,
      order.id,
      'state',
      new Set(),
    );
    expect(columnsOf(state)).toEqual({ Order: 0, OrderLine: 1 });
    expect(state.relations.map(({ from, to }) => [from, to])).toEqual([
      [order.id, line.id],
    ]);
  });

  it('offers the relations the element takes part in, invokes first when it has some', () => {
    expect(relationKindsOf(exploration, order.id)).toEqual([
      'state',
      'dependsOn',
    ]);
    expect(firstRelationOf(['state', 'invokes'])).toBe('invokes');
    expect(firstRelationOf(['state', 'dependsOn'])).toBe('state');
    expect(firstRelationOf([])).toBeNull();
  });

  it('draws a relation both ways as one line with an arrowhead at each end', () => {
    const around = relationsAround(
      exploration,
      elements,
      order.id,
      'dependsOn',
      new Set(),
    );
    expect(
      around.relations.map(({ from, to, both }) => [from, to, both]),
    ).toEqual([
      [service.id, order.id, false],
      [repository.id, order.id, true],
    ]);
    expect(columnsOf(around)['Orders']).toBe(-1);
  });

  it('takes the calls of a service’s behaviors as its own, when asked', () => {
    const behaviors = callingBehaviorsOf(exploration, service.id);
    expect([...behaviors]).toEqual([place.id]);
    expect(relationKindsOf(exploration, service.id)).toEqual(['dependsOn']);
    expect(relationKindsOf(exploration, service.id, behaviors)).toEqual([
      'invokes',
      'dependsOn',
    ]);
    const around = relationsAround(
      exploration,
      elements,
      service.id,
      'invokes',
      new Set(),
      behaviors,
    );
    expect(columnsOf(around)).toEqual({ OrderService: 0, Save: 1 });
    expect(callingBehaviorsOf(exploration, order.id).size).toBe(0);
  });

  it('leaves out a hidden kind, still counting it among what it reached', () => {
    const around = relationsAround(
      exploration,
      elements,
      order.id,
      'dependsOn',
      new Set(['repository']),
    );
    expect(columnsOf(around)).toEqual({ Order: 0, OrderService: -1 });
    expect(around.reached.map(({ name }) => name)).toEqual([
      'OrderService',
      'Orders',
    ]);
  });
});
