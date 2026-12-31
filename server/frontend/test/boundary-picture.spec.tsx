import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { SystemModel } from '#backend/app/system-model/system-model.ts';
import { boundaryOf } from '../src/features/system-model/boundary';
import { explorationOf } from '../src/features/system-model/system-model-exploration';
import {
  BoundaryPicture,
  type BoundaryReading,
} from '../src/features/system-model/ui/exploration/boundary-picture';
import { MantineProvider } from '../src/shared/design-system/provider';
import scanned from './fixtures/ecommerce-dotnet.system-model.json';

const exploration = explorationOf(SystemModel.parse(scanned));
const elements = new Map(exploration.elements.map((each) => [each.id, each]));
const boundary = boundaryOf(
  exploration,
  elements,
  'building_block|Sales.Orders.Order',
)!;

const MONEY = 'building_block|Sales.Commons.Money';

const draw = (reading: Partial<BoundaryReading> = {}) =>
  renderToStaticMarkup(
    <MantineProvider>
      <BoundaryPicture
        boundary={boundary}
        reading={{
          depth: Infinity,
          primitives: true,
          behaviors: true,
          outside: true,
          selected: null,
          changes: undefined,
          onRead: () => {},
          ...reading,
        }}
      />
    </MantineProvider>,
  );

const labelsOf = (html: string) =>
  [...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map(
    ([, label]) => label ?? '',
  );

const framesOf = (html: string) =>
  [...html.matchAll(/data-part="frame"/g)].length;

describe('The picture of a boundary', () => {
  it('frames the aggregate, and each entity and value under it that holds state', () => {
    const html = draw();
    expect(html).toMatch(
      /data-part="frame"[^>]*data-shape="box"[^>]*data-element="building_block\|Sales.Orders.Order"/,
    );
    expect(html).toMatch(
      /data-part="frame"[^>]*data-shape="box"[^>]*data-element="building_block\|Sales.Orders.Order Item"/,
    );
    expect(html).toMatch(
      /data-part="frame"[^>]*data-shape="bevel"[^>]*data-element="building_block\|Sales.Commons.Money"/,
    );
    expect(html).toMatch(/<ul[^>]*aria-label="State of Order Item"/);
  });

  it('says what each part is, how many it holds and where it comes from', () => {
    const labels = labelsOf(draw());
    expect(labels).toContain('Order, Building Block · Aggregate');
    expect(labels).toContain('Order Item, Building Block · Entity, many');
    expect(labels).toContain(
      'Money, Building Block · Value Object, from Commons',
    );
    expect(labels).toContain('Add, Behavior');
    expect(labels).toContain('Order Factory, Building Block · Factory');
  });

  it('draws the cardinality as a mark after the type, never in brackets', () => {
    const html = draw();
    expect(html).toMatch(/Order Item<span[^>]*>, many<\/span>/);
    expect(html).not.toContain('[*]');
  });

  it('draws a value that holds nothing more as a tag, not a frame', () => {
    expect(draw()).toMatch(
      /<button[^>]*data-shape="bevel"[^>]*data-element="building_block\|Sales.Commons.Currency"[^>]*data-part="tag"/,
    );
  });

  it('folds what lies deeper than the depth, and says so', () => {
    expect(framesOf(draw({ depth: 1 }))).toBe(1);
    expect(labelsOf(draw({ depth: 1 }))).toContain(
      'Order Item, Building Block · Entity, many, folded',
    );
    expect(framesOf(draw({ depth: 2 }))).toBeLessThan(framesOf(draw()));
    expect(
      labelsOf(draw()).filter((label) => label.endsWith('folded')),
    ).toEqual([]);
  });

  it('leaves the primitives out when they are switched off', () => {
    expect(draw()).toContain('IsPlaced');
    const bare = draw({ primitives: false, behaviors: false });
    expect(bare).not.toContain('IsPlaced');
    expect(bare).toMatch(
      /<button[^>]*data-element="building_block\|Sales.Orders.OrderId"[^>]*data-part="tag"/,
    );
    expect(labelsOf(bare)).not.toContain(
      'OrderId, Building Block · Value Object, folded',
    );
  });

  it('sets the behaviors of each entity and value on its frame, as the aggregate has its own', () => {
    const html = draw();
    const framed = (id: string) =>
      html.search(
        new RegExp(
          `data-part="frame"[^>]*data-element="${id}"`.replace('|', '\\|'),
        ),
      );
    for (const [name, id] of [
      ['Order', 'building_block|Sales.Orders.Order'],
      ['Order Item', 'building_block|Sales.Orders.Order Item'],
      ['Money', MONEY],
    ] as const) {
      const exposed = html.indexOf(`aria-label="Behaviors ${name} exposes"`);
      expect(exposed).toBeGreaterThan(-1);
      expect(exposed).toBeLessThan(framed(id));
    }
    expect(labelsOf(html)).toContain('HasSameDataAs, Behavior');
  });

  it('frames a value for its behaviors alone, with no state to list', () => {
    const framed =
      /data-part="frame"[^>]*data-element="building_block\|Sales.Orders.OrderId"/;
    const bare = draw({ primitives: false });
    expect(bare).toMatch(framed);
    expect(bare).toContain('aria-label="Behaviors OrderId exposes"');
    expect(bare).not.toContain('aria-label="State of OrderId"');
    expect(draw({ primitives: false, behaviors: false })).not.toMatch(framed);
  });

  it('leaves out the behaviors and what is outside when they are switched off', () => {
    expect(draw()).toContain('aria-label="Behaviors Order exposes"');
    expect(draw()).toContain('aria-label="Outside the boundary"');
    expect(draw()).toContain('loads · saves');
    const alone = draw({ behaviors: false, outside: false });
    expect(alone).not.toContain('exposes"');
    expect(alone).not.toContain('Outside the boundary');
  });

  it('marks every place the selected element is drawn', () => {
    const html = draw({ selected: MONEY });
    const pressed = [
      ...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*>/g),
    ];
    expect(pressed.length).toBeGreaterThan(0);
    expect(
      pressed.every(([button]) => button.includes('aria-label="Money,')),
    ).toBe(true);
    expect(html).toMatch(
      /data-state="selected"[^>]*data-element="building_block\|Sales.Commons.Money"/,
    );
    expect(draw()).not.toContain('data-state="selected"');
  });

  it('says what a design does to a part', () => {
    const html = draw({ changes: new Map([[MONEY, 'added']]) });
    expect(html).toMatch(
      /data-change="added"[^>]*data-element="building_block\|Sales.Commons.Money"/,
    );
    expect(labelsOf(html)).toContain(
      'Money, Building Block · Value Object, from Commons, added',
    );
  });
});
