import { describe, expect, it } from 'vitest';
import { adhkar, chapters } from '../data';
import { mergeDhikrProgress, mergeFavorites, mergeTasbih, mergeUserState, translateAuthError } from '../cloudSync';

describe('account sync and auth helpers', () => {
  it('translates common Supabase authentication messages into clear Arabic', () => {
    expect(translateAuthError({ message: 'Invalid login credentials' })).toContain('غير صحيحة');
    expect(translateAuthError({ message: 'User already registered' })).toContain('مسجّل من قبل');
    expect(translateAuthError({ message: 'Password should be at least 6 characters' })).toContain('٦ أحرف');
    expect(translateAuthError({ message: 'Failed to fetch' })).toContain('تعذّر الاتصال');
  });

  it('merges local and remote favorites without duplicates while dropping invalid entries', () => {
    const merged = mergeFavorites(
      [
        { key: 'surah-1', type: 'surah', surah: 1 },
        { key: 'invalid-999', type: 'surah', surah: 999 },
      ],
      [
        { key: 'surah-1', type: 'surah', surah: 1 },
        { key: 'ayah-2-255', type: 'ayah', surah: 2, ayah: 255 },
      ],
      chapters,
      adhkar,
    );
    expect(merged.map((item) => item.key)).toEqual(['surah-1', 'ayah-2-255']);
  });

  it('keeps local tasbih progress when remote starts at zero', () => {
    const result = mergeTasbih(
      { phrase: 'الْحَمْدُ لِلَّهِ', target: 33, count: 14 },
      { phrase: 'سُبْحَانَ اللَّهِ', target: 33, count: 0 },
    );
    expect(result).toEqual({ phrase: 'الْحَمْدُ لِلَّهِ', target: 33, count: 14 });
  });

  it('merges same-day dhikr counters using the highest progress for each entry', () => {
    const merged = mergeDhikrProgress(
      { date: '2026-12-07', values: { '1-1': 3, '1-2': 1 } },
      { date: '2026-12-07', values: { '1-1': 1, '1-3': 5 } },
      '2026-12-07',
    );
    expect(merged).toEqual({ date: '2026-12-07', values: { '1-1': 3, '1-2': 1, '1-3': 5 } });
  });

  it('merges full user_state safely into normalized local shapes', () => {
    const merged = mergeUserState({
      local: {
        favorites: [{ key: 'surah-18', type: 'surah', surah: 18 }],
        lastRead: { surah: 18, ayah: 10 },
        tasbih: { phrase: 'سُبْحَانَ اللَّهِ', target: 33, count: 7 },
        dhikrProgress: { date: '2026-12-07', values: { '1-1': 2 } },
        settings: { quranFontSize: 32 },
        location: { id: 'cairo', label: 'القاهرة', latitude: 30.0444, longitude: 31.2357, timeZone: 'Africa/Cairo' },
        methodId: 5,
        theme: 'dark',
      },
      remote: {
        favorites: [{ key: 'surah-36', type: 'surah', surah: 36 }],
        last_read: { surah: 2, ayah: 15 },
        tasbih: { phrase: 'سُبْحَانَ اللَّهِ', target: 33, count: 20 },
        dhikr_progress: { date: '2026-12-07', values: { '1-1': 4 } },
        settings: { quranFontSize: 36, adhanAudioEnabled: false },
        prayer_city: { id: 'makkah', label: 'مكة المكرمة', latitude: 21.3891, longitude: 39.8579, timeZone: 'Asia/Riyadh' },
        prayer_method: 4,
        theme: 'light',
      },
      chapters,
      categories: adhkar,
      today: '2026-12-07',
    });

    expect(merged.favorites.map((item) => item.key)).toEqual(['surah-36', 'surah-18']);
    expect(merged.lastRead).toEqual({ surah: 2, ayah: 15 });
    expect(merged.tasbih.count).toBe(20);
    expect(merged.dhikrProgress.values['1-1']).toBe(4);
    expect(merged.settings.quranFontSize).toBe(36);
    expect(merged.settings.adhanAudioEnabled).toBe(false);
    expect(merged.location.id).toBe('makkah');
    expect(merged.methodId).toBe(4);
    expect(merged.theme).toBe('light');
  });
});
