import { describe, expect, it } from 'vitest';
import { parseUserNumber } from '../src/domain/format';
import { counted, plural, translate } from '../src/i18n/core';
import { en } from '../src/i18n/messages/en';
import { uk } from '../src/i18n/messages/uk';

describe('translations', () => {
  it('keeps the English and Ukrainian dictionaries in sync', () => {
    expect(Object.keys(uk).sort()).toEqual(Object.keys(en).sort());
  });

  it('uses Ukrainian plural forms', () => {
    expect(plural('uk', 'common.order', 1)).toBe('ордер');
    expect(plural('uk', 'common.order', 2)).toBe('ордери');
    expect(plural('uk', 'common.order', 5)).toBe('ордерів');
    expect(counted('uk', 'common.order', 3)).toBe('3 ордери');
  });

  it('uses English plural forms through the shared fallback', () => {
    expect(plural('en', 'common.order', 1)).toBe('order');
    expect(plural('en', 'common.order', 2)).toBe('orders');
  });

  it('interpolates values', () => {
    expect(
      translate('uk', 'target.nothingYet', { percent: '20%' }),
    ).toContain('20%');
    expect(
      translate('en', 'target.nothingYet', { percent: '20%' }),
    ).toContain('20%');
  });
});

describe('locale number parsing', () => {
  it('reads Ukrainian decimal commas and spaced grouping', () => {
    expect(parseUserNumber('1 234,56', 'uk-UA')).toBe(1234.56);
    expect(parseUserNumber('12,5', 'uk-UA')).toBe(12.5);
  });

  it('keeps English comma grouping', () => {
    expect(parseUserNumber('1,234.56', 'en-US')).toBe(1234.56);
  });
});
