import { describe, expect, it } from 'bun:test';
import type { Views } from '#backend/app/views/views.ts';
import {
  agentViewsChange,
  hasDrawn,
  sameViews,
} from '../src/features/system-model/agent-views';

const view = (id: string, holds: string[]) => ({
  id,
  name: id,
  by: 'agent' as const,
  holds,
  places: {},
});

const before: Views = {
  views: [view('view|a', ['x', 'y']), view('view|b', ['z'])],
  names: {},
};

describe('what the agent did to the views', () => {
  it('draws what it added to a view and takes away what it removed', () => {
    const after = {
      ...before,
      views: [view('view|a', ['x', 'w']), view('view|b', ['z'])],
      opened: { view: 'view|a', at: '2026-12-21T10:00:00Z' },
    };
    expect(agentViewsChange(before, after)).toEqual({
      open: 'view|a',
      created: [],
      deleted: [],
      drawn: [
        { view: 'view|a', ids: ['w'], shown: true },
        { view: 'view|a', ids: ['y'], shown: false },
      ],
    });
  });

  it('names a view it made or deleted, and opens again only on a newer ask', () => {
    const opened = { view: 'view|c', at: '2026-12-21T10:00:00Z' };
    const after = {
      ...before,
      views: [view('view|a', ['x', 'y']), view('view|c', ['q'])],
      opened,
    };
    expect(agentViewsChange(before, after)).toMatchObject({
      open: 'view|c',
      created: ['view|c'],
      deleted: ['view|b'],
    });
    expect(
      agentViewsChange({ ...after }, { ...after, names: { 'layer|x': 'X' } })
        .open,
    ).toBeNull();
  });

  it('tells the page’s own saves from a change made elsewhere by their content', () => {
    expect(sameViews(before, structuredClone(before))).toBe(true);
    expect(sameViews(before, { ...before, names: { 'layer|x': 'X' } })).toBe(
      false,
    );
  });

  it('takes what the canvas drew for a view only once it drew some of what the view holds', () => {
    expect(hasDrawn(['a', 'b'], [])).toBe(false);
    expect(hasDrawn(['a', 'b'], ['c'])).toBe(false);
    expect(hasDrawn(['a', 'b'], ['b', 'c'])).toBe(true);
    expect(hasDrawn([], ['c'])).toBe(true);
  });
});
