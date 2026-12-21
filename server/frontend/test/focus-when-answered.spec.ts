import { describe, expect, it } from 'bun:test';
import { takesFocus } from '../src/features/agent/use-focus-when-answered';

const body = { tag: 'body' } as unknown as Element;
const composer = { tag: 'textarea' } as unknown as Element;

describe('focus after a request is answered', () => {
  it('is taken back only when the answer has just come and focus was lost', () => {
    expect(takesFocus(true, false, body, body)).toBe(true);
    expect(takesFocus(true, false, null, body)).toBe(true);
  });

  it('is left where the person put it, and not taken on first sight', () => {
    expect(takesFocus(true, false, composer, body)).toBe(false);
    expect(takesFocus(true, true, body, body)).toBe(false);
    expect(takesFocus(false, false, body, body)).toBe(false);
  });
});
