import { describe, expect, it } from 'bun:test';
import {
  governedRuleOf,
  ruleCountOf,
} from '../src/features/system-model/governed-rules';
import {
  CONFIRM_PRICES,
  CONFIRMED_PRICES_RULE,
  MONEY,
  PLACE_ORDER,
  rules,
} from './ecommerce';

describe('The rules behaviors govern', () => {
  it('are kept under the behavior that tells them', () => {
    expect(rules.get(PLACE_ORDER)?.map(({ name }) => name)).toEqual([
      'Order is placed only with confirmed prices',
    ]);
    expect(rules.get(CONFIRM_PRICES)?.map(({ name }) => name)).toEqual([
      'Offer must match the order',
      'Prices of placed order are final',
    ]);
  });

  it('give a rule by its id, whichever behavior tells it', () => {
    expect(governedRuleOf(rules, CONFIRMED_PRICES_RULE)?.name).toBe(
      'Order is placed only with confirmed prices',
    );
    expect(governedRuleOf(rules, PLACE_ORDER)).toBeUndefined();
  });

  it('are counted in words, and not at all for a behavior that tells none', () => {
    expect(ruleCountOf(rules, PLACE_ORDER)).toBe('1 rule');
    expect(ruleCountOf(rules, CONFIRM_PRICES)).toBe('2 rules');
    expect(ruleCountOf(rules, MONEY)).toBe('');
  });
});
