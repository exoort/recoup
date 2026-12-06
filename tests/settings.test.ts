import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/lib/settings';

describe('normalizeSettings', () => {
  it('defaults to the recovery exit mode', () => {
    expect(normalizeSettings({}).exitMode).toBe('recover');
    expect(DEFAULT_SETTINGS.exitMode).toBe('recover');
  });

  it('keeps a valid profit-only exit mode', () => {
    expect(normalizeSettings({ exitMode: 'profit' }).exitMode).toBe('profit');
  });

  it('falls back for an unknown exit mode', () => {
    expect(normalizeSettings({ exitMode: 'sell-everything' }).exitMode).toBe('recover');
  });

  it('keeps unique break-even lot ids and ignores invalid entries', () => {
    const settings = normalizeSettings({
      breakEvenLotIds: ['lot_a', 'lot_a', 42, '', null, 'lot_b'],
    });

    expect(settings.breakEvenLotIds).toEqual(['lot_a', 'lot_b']);
    expect(DEFAULT_SETTINGS.breakEvenLotIds).toEqual([]);
  });

  it('defaults break-even fixes to none', () => {
    expect(normalizeSettings({}).breakEvenLotIds).toEqual([]);
  });
});
