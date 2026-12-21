import { expect, it } from 'bun:test';
import { isManyAtOnce } from '../src/features/system-model/ui/exploration/many-at-once';

it('asks first only when more than 500 elements would be drawn at once', () => {
  expect(isManyAtOnce(500)).toBe(false);
  expect(isManyAtOnce(501)).toBe(true);
});
