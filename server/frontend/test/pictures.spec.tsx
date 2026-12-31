import { describe, expect, it } from 'bun:test';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  messageFlowOf,
  messageIndexOf,
} from '../src/features/system-model/message-flow';
import { MessageFlowPicture } from '../src/features/system-model/ui/exploration/message-flow-picture';
import type { RuledReading } from '../src/features/system-model/ui/exploration/picture-face';
import { VariantsPicture } from '../src/features/system-model/ui/exploration/variants-picture';
import { variantsOf } from '../src/features/system-model/variants';
import { MantineProvider } from '../src/shared/design-system/provider';
import {
  calls,
  CONFIRM_PRICES,
  CONFIRMED_PRICES_RULE,
  elements,
  exploration,
  FULFILL_ORDER,
  labelsOf,
  OFFER_MODIFIER,
  ORDER_PLACE,
  PLACE_ORDER,
  PRICE_CHANGES_POLICY,
  rules,
  UNREAD,
  WHOLESALE,
} from './ecommerce';

const reading = { ...UNREAD, rules };

const draw = (picture: ReactNode) =>
  renderToStaticMarkup(<MantineProvider>{picture}</MantineProvider>);

const steps = messageFlowOf(
  messageIndexOf(exploration, elements),
  elements,
  WHOLESALE,
);
const drawVariants = (contract: string, selected: string | null = null) =>
  draw(
    <VariantsPicture
      variants={variantsOf(exploration, calls, elements, contract)!}
      reading={{ ...reading, selected }}
    />,
  );

const drawFlow = (read: Partial<RuledReading> = {}) =>
  draw(<MessageFlowPicture steps={steps} reading={{ ...reading, ...read }} />);

describe('The picture of a message flow', () => {
  const html = drawFlow();

  it('names its lanes, and draws a step in each', () => {
    for (const lane of [
      'Who',
      'Asks',
      'Handled by',
      'Rules',
      'Results in',
      'Then',
    ])
      expect(html).toContain(`>${lane}</span>`);
    expect([...html.matchAll(/<li aria-label="Step ([^"]*)"/g)]).toHaveLength(
      5,
    );
  });

  it('says what each card is', () => {
    const labels = labelsOf(html);
    expect(labels).toContain('Client, Actor');
    expect(labels).toContain('ConfirmOffer, Building Block · Command');
    expect(labels).toContain('Confirm offer, Behavior');
    expect(labels).toContain('OfferConfirmed, Building Block · Event');
  });

  it('says who holds a behavior and how many rules it tells', () => {
    expect(html).toContain('WholesaleOrderingService · 1 rule<');
    expect(html).toMatch(
      new RegExp(
        `data-shape="pill"[^>]*data-element="${PLACE_ORDER.replaceAll('|', '\\|')}"`,
      ),
    );
  });

  it('lists the rules a step tells, between its handler and what results', () => {
    const told = html.indexOf(
      'aria-label="Rules of WholesaleOrderingService · Place wholesale order"',
    );
    expect(told).toBeGreaterThan(
      html.indexOf('aria-label="Place wholesale order, Behavior"'),
    );
    expect(told).toBeLessThan(
      html.indexOf('aria-label="OrderPlaced, Building Block · Event"'),
    );
    expect(html).toMatch(
      /<button[^>]*aria-pressed="false"[^>]*>.*?<span>Order is placed only with confirmed prices<\/span><span[^>]*>Validation<\/span><\/button>/,
    );
    expect(html).not.toContain(
      'aria-label="Rules of WholesaleOrderingService · Calculate offer"',
    );
  });

  it('lists the rules of every behavior the handler calls, under who tells them', () => {
    const called = drawFlow({
      rules: new Map([
        ...rules,
        [ORDER_PLACE, rules.get(CONFIRM_PRICES) ?? []],
      ]),
    });
    const own = called.indexOf(
      'aria-label="Rules of WholesaleOrderingService · Place wholesale order"',
    );
    const below = called.indexOf('aria-label="Rules of Order · Place"');
    expect(own).toBeGreaterThan(-1);
    expect(below).toBeGreaterThan(own);
    expect(below).toBeLessThan(
      called.indexOf('aria-label="OrderPlaced, Building Block · Event"'),
    );
    expect(called).toMatch(
      /aria-label="Rules of Order · Place"><p[^>]*>Order · Place<\/p><ul>.*?<span>Offer must match the order<\/span>.*?<span>Prices of placed order are final<\/span>/,
    );
  });

  it('lists the rules of what takes a result under it', () => {
    const taken = drawFlow({
      rules: new Map([[FULFILL_ORDER, rules.get(CONFIRM_PRICES) ?? []]]),
    });
    expect(
      taken.indexOf(
        'aria-label="Rules of OrderPlacedHandler · Fulfill wholesale order"',
      ),
    ).toBeGreaterThan(taken.indexOf('aria-label="Takes OrderPlaced"'));
  });

  it('shows the rule in hand as pressed', () => {
    const read = drawFlow({ selected: CONFIRMED_PRICES_RULE });
    expect(read).toMatch(
      /<button[^>]*data-state="selected"[^>]*>.*?<span>Order is placed only with confirmed prices<\/span>/,
    );
    expect([...read.matchAll(/aria-pressed="true"/g)]).toHaveLength(1);
    expect(html).not.toContain('aria-pressed="true"');
  });

  it('marks a join the model does not record as by type, in words', () => {
    expect(html).toMatch(
      /<li data-join="typed"><span[^>]*data-tip="Joined by type[^"]*"[^>]*>by type<\/span>/,
    );
    expect(html).toContain('<li data-join="recorded">');
    expect(html).toMatch(/<ul[^>]*aria-label="Takes OrderPlaced"/);
  });

  it('says so when nothing takes a result', () => {
    expect(html).toContain('Nothing takes it');
  });
});

describe('The picture of variants', () => {
  it('frames the contract between who uses it and who chooses a variant', () => {
    const html = drawVariants(PRICE_CHANGES_POLICY);
    expect(html).toMatch(/<section[^>]*aria-label="Used by"/);
    expect(html).toMatch(/<section[^>]*aria-label="Chosen by"/);
    expect(html).toMatch(
      /data-part="frame"[^>]*data-element="building_block\|Sales.Orders.PriceChanges.PriceChangesPolicy"/,
    );
    expect(html).toContain('Order · 2 rules<');
  });

  it('has a row for each variant and a column for each behavior asked', () => {
    const html = drawVariants(PRICE_CHANGES_POLICY);
    expect(html).toContain(
      '<th scope="col">CanChangePrices(Quote, Quote)</th>',
    );
    expect([...html.matchAll(/<th scope="row"/g)]).toHaveLength(2);
    expect(labelsOf(html)).toContain(
      'AllowAnyPriceChanges, Building Block · Domain Service',
    );
  });

  it('sets a variant of a variant in, and says what each has besides', () => {
    const html = drawVariants(OFFER_MODIFIER);
    expect([
      ...html.matchAll(/<th scope="row" data-below="true"/g),
    ]).toHaveLength(2);
    expect(html).toMatch(/<dt[^>]*>Adds<\/dt>/);
    expect(html).toMatch(/<dt[^>]*>Calls<\/dt>/);
    expect(html).toMatch(/<dt[^>]*>Also is<\/dt>/);
    expect(html).toContain('_baseDiscount');
  });

  it('shows what is in hand as selected', () => {
    expect(drawVariants(OFFER_MODIFIER, OFFER_MODIFIER)).toMatch(
      /data-part="frame"[^>]*data-state="selected"[^>]*data-element="building_block\|Sales.Pricing.OfferModifier"/,
    );
  });
});
