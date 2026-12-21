import { expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArrangingProgress } from '../src/features/system-model/ui/exploration/arranging-progress';
import { MantineProvider } from '../src/shared/design-system/provider';
import { createStore } from '../src/shared/store';

const htmlOf = (spent: number | null) =>
  renderToStaticMarkup(
    <MantineProvider>
      <ArrangingProgress arranged={createStore(spent)} count={812} />
    </MantineProvider>,
  );

it('shows nothing while the arranging is quick enough not to be seen', () => {
  const html = htmlOf(null);
  expect(html).not.toContain('<output');
  expect(html).not.toContain('progressbar');
});

it('says what it arranges in a live region, so it is announced', () => {
  expect(htmlOf(0.4)).toMatch(/<output[^>]*>Arranging 812 elements…<\/output>/);
});

it('draws how far it is on the way, named for what reads it', () => {
  const html = htmlOf(0.4);
  expect(html).toContain('role="progressbar"');
  expect(html).toContain('aria-valuenow="40"');
  expect(html).toContain('aria-label="Arranging the diagram"');
});
