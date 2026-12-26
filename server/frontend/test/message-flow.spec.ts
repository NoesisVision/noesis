import { describe, expect, it } from 'bun:test';
import {
  type FlowStep,
  hasMessageFlow,
  messageFlowOf,
  messageIndexOf,
} from '../src/features/system-model/message-flow';
import {
  CONFIRM_OFFER,
  elements,
  exploration,
  MONEY,
  namesOf,
  PLACE_ORDER,
  WHOLESALE,
} from './ecommerce';

const messages = messageIndexOf(exploration, elements);

const flowOf = (id: string) => messageFlowOf(messages, elements, id);

const stepOf = (id: string, behavior: string) =>
  flowOf(id).find((step) => step.behavior.id === behavior);

const runsOf = (step: FlowStep | undefined) =>
  (step?.chain ?? []).map(
    ({ behavior, holder }) => `${holder?.name}.${behavior.name}`,
  );

const takersOf = (step: FlowStep | undefined) =>
  (step?.results ?? []).flatMap(({ message, takers }) =>
    takers.map(
      ({ step: next, recorded }) =>
        `${message.name} -> ${next.holder?.name}.${next.behavior.name}, ${recorded ? 'recorded' : 'by type'}`,
    ),
  );

describe('The message flow of an element', () => {
  it('tells a manual process as the behaviors it runs, by name', () => {
    expect(flowOf(WHOLESALE).map(({ behavior }) => behavior.name)).toEqual([
      'Add product to wholesale order',
      'Calculate offer',
      'Confirm offer',
      'Create wholesale order',
      'Place wholesale order',
    ]);
  });

  it('says who asks a step, with what, who handles it and what results', () => {
    const step = stepOf(WHOLESALE, CONFIRM_OFFER);
    expect(namesOf(step?.actors ?? [])).toEqual(['Client']);
    expect(namesOf(step?.asks ?? [])).toEqual(['ConfirmOffer']);
    expect(step?.holder?.name).toBe('WholesaleOrderingService');
    expect(step?.results.map(({ message }) => message.name)).toEqual([
      'OfferConfirmed',
    ]);
  });

  it('joins a result to what takes it, and says whether the model records the call', () => {
    expect(takersOf(stepOf(WHOLESALE, PLACE_ORDER))).toEqual([
      'OrderPlaced -> OrderPlacedHandler.Fulfill wholesale order, by type',
      'OrderPlaced -> OrderEventsOutbox.Add, recorded',
    ]);
  });

  it('follows a step from its handler through every behavior it calls', () => {
    expect(runsOf(stepOf(WHOLESALE, PLACE_ORDER))).toEqual([
      'WholesaleOrderingService.Place wholesale order',
      'Order Repository.GetBy',
      'Clock.Now',
      'Order.Place',
      'Order Repository.Save(Order)',
      'Order Repository.GetHeaderBy',
      'OrderEventsOutbox.Add',
      'Order PriceAgreement.IsValidOn',
    ]);
  });

  it('follows what takes a result only through what has not run before it', () => {
    const [result] = stepOf(WHOLESALE, PLACE_ORDER)?.results ?? [];
    expect(
      result?.takers.map(({ step }) => [step.behavior.name, runsOf(step)]),
    ).toEqual([
      [
        'Fulfill wholesale order',
        ['OrderPlacedHandler.Fulfill wholesale order'],
      ],
      ['Add', []],
    ]);
  });

  it('leaves a result nothing takes without takers', () => {
    const step = flowOf(WHOLESALE).find(
      ({ behavior }) => behavior.name === 'Calculate offer',
    );
    expect(step?.results.map(({ takers }) => takers.length)).toEqual([0]);
  });

  it('starts a behavior from itself, and a message from what returns or takes it', () => {
    expect(flowOf(CONFIRM_OFFER).map(({ behavior }) => behavior.id)).toEqual([
      CONFIRM_OFFER,
    ]);
    expect(
      flowOf('building_block|Sales.OnlineOrdering.OrderPlaced').map(
        ({ behavior }) => behavior.name,
      ),
    ).toEqual(['Place online order']);
  });

  it('is not told for what handles no message', () => {
    expect(hasMessageFlow(messages, elements, WHOLESALE)).toBe(true);
    expect(hasMessageFlow(messages, elements, MONEY)).toBe(false);
    expect(hasMessageFlow(messages, elements, 'module|Sales')).toBe(false);
    expect(flowOf(MONEY)).toEqual([]);
  });
});
