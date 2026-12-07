import { describe, expect, it } from 'vitest';
import { DEFAULT_TASBIH, normalizeDhikrProgress, normalizeFavorites, normalizeLastRead, normalizePrayerMethod, normalizeTasbih } from '../persistedState';

describe('stored state recovery', () => {
  it('keeps valid favorites while dropping broken or inconsistent entries', () => {
    const chapters = [{ id: 1, total_verses: 7 }];
    const categories = [{ id: 1, array: [{ id: 1 }] }];
    const surah = { key: 'surah-1', type: 'surah', surah: 1 };
    const ayah = { key: 'ayah-1-7', type: 'ayah', surah: 1, ayah: 7 };
    const dhikr = { key: 'dhikr-1-1', type: 'dhikr', category: 1, item: 1 };
    const broken = [null, 2, {}, { key: '' }, { key: 'unknown', type: 'unknown' },
      { key: 'ayah-1-1', type: 'ayah', surah: 1, ayah: { toString: null, valueOf: null } },
      { key: 'ayah-1-8', type: 'ayah', surah: 1, ayah: 8 },
      { key: 'ayah-1-2', type: 'ayah', surah: 1, ayah: 3 },
      { key: 'surah-2', type: 'surah', surah: 2 },
      { key: 'dhikr-1-2', type: 'dhikr', category: 1, item: 2 }];
    expect(normalizeFavorites(null, chapters, categories)).toEqual([]);
    expect(normalizeFavorites([surah, ...broken, { ...ayah, ayah: '7' }, dhikr, surah], chapters, categories)).toEqual([surah, ayah, dhikr]);
  });

  it('restores safe tasbih settings without losing valid numbers', () => {
    expect(normalizeTasbih(null)).toEqual(DEFAULT_TASBIH);
    expect(normalizeTasbih({ phrase: {}, target: -5, count: 'bad' })).toEqual(DEFAULT_TASBIH);
    expect(normalizeTasbih({ phrase: 'الحمد لله', target: '99', count: '12' })).toEqual({ phrase: 'الحمد لله', target: 99, count: 12 });
  });

  it('only resumes a valid surah and verse', () => {
    const chapters = [{ id: 1, total_verses: 7 }];
    expect(normalizeLastRead({ surah: '1', ayah: '7' }, chapters)).toEqual({ surah: 1, ayah: 7 });
    expect(normalizeLastRead({ surah: 1, ayah: 8 }, chapters)).toBeNull();
    expect(normalizeLastRead({ surah: 1, ayah: {} }, chapters)).toBeNull();
  });

  it('preserves valid daily counts and discards invalid ones', () => {
    const progress = { date: '2026-12-05', values: { '1-1': '2', '1-2': 0, '1-3': null, '1-4': -1 } };
    expect(normalizeDhikrProgress(progress, '2026-12-05')).toEqual({ date: '2026-12-05', values: { '1-1': 2, '1-2': 0 } });
    expect(normalizeDhikrProgress({ date: 'x', values: null }, '2026-12-05')).toEqual({ date: '2026-12-05', values: {} });
  });

  it('falls back to a supported prayer calculation method', () => {
    const methods = [{ id: 3 }, { id: 5 }];
    expect(normalizePrayerMethod('3', methods)).toBe(3);
    expect(normalizePrayerMethod(999, methods)).toBe(5);
  });
});
