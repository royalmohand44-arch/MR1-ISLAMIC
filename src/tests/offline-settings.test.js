import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import chaptersData from '../content/chapters.json';
import { parseTanzilText } from '../quranText';
import { DEFAULT_SETTINGS, normalizeSettings, validClockTime } from '../settings';
import { DAILY_VERSES, INSPIRATIONAL_PHRASES, pickDailyVerse } from '../quotes';
import { audioOfflineKey, formatBytesArabic } from '../offline';

const chapters = chaptersData.chapters;
const quran = parseTanzilText(readFileSync('public/data/quran-uthmani.txt', 'utf8'), chapters);

describe('settings normalization & validation', () => {
  it('restores safe defaults for malformed or out-of-range fields', () => {
    const normalized = normalizeSettings({
      quranFontSize: 120,
      defaultTafsir: 'unknown.edition',
      defaultTranslation: 'invalid.lang',
      adhanVolume: -4,
      prayerReminderOffset: 99,
      prayerAlerts: { Fajr: false, Dhuhr: 'yes', FakePrayer: true },
      adhkarReminders: {
        morning: { enabled: false, time: '99:99' },
        evening: { enabled: true, time: '17:45' },
      },
      autoCalculateOffline: 'invalid',
    });

    expect(normalized.quranFontSize).toBe(DEFAULT_SETTINGS.quranFontSize);
    expect(normalized.defaultTafsir).toBe(DEFAULT_SETTINGS.defaultTafsir);
    expect(normalized.defaultTranslation).toBe('');
    expect(normalized.adhanVolume).toBe(0.1);
    expect(normalized.prayerReminderOffset).toBe(DEFAULT_SETTINGS.prayerReminderOffset);
    expect(normalized.prayerAlerts).toEqual({
      Fajr: false, Dhuhr: true, Asr: true, Maghrib: true, Isha: true,
    });
    expect(normalized.adhkarReminders.morning).toEqual({
      enabled: false,
      time: DEFAULT_SETTINGS.adhkarReminders.morning.time,
    });
    expect(normalized.adhkarReminders.evening).toEqual({ enabled: true, time: '17:45' });
    expect(normalized.autoCalculateOffline).toBe(false);
    expect(normalized.khatmahReminder).toEqual(DEFAULT_SETTINGS.khatmahReminder);
    expect(normalized.fridayReminder).toEqual(DEFAULT_SETTINGS.fridayReminder);
  });

  it('validates 24-hour clock format strings strictly', () => {
    expect(validClockTime('05:30', '06:00')).toBe('05:30');
    expect(validClockTime('23:59', '06:00')).toBe('23:59');
    expect(validClockTime('24:00', '06:00')).toBe('06:00');
    expect(validClockTime('5:30', '06:00')).toBe('06:00');
    expect(validClockTime('abc', '06:00')).toBe('06:00');
  });
});

describe('daily quotes and verbatim Uthmani verification', () => {
  it('matches every curated daily verse against the verified Uthmani source text', () => {
    expect(DAILY_VERSES.length).toBeGreaterThanOrEqual(8);
    for (const entry of DAILY_VERSES) {
      const verse = quran[String(entry.surah)]?.[entry.ayah - 1];
      expect(verse, `missing ${entry.surah}:${entry.ayah}`).toBeDefined();
      expect(verse.text.includes(entry.text), `${entry.surah}:${entry.ayah} mismatch`).toBe(true);
    }
  });

  it('rotates deterministic daily verses across days and defines inspirational phrases', () => {
    const day1 = pickDailyVerse(new Date('2026-12-05T10:00:00Z'));
    const day2 = pickDailyVerse(new Date('2026-12-06T10:00:00Z'));
    expect(day1).not.toEqual(day2);
    expect(INSPIRATIONAL_PHRASES.length).toBeGreaterThanOrEqual(4);
  });
});

describe('bundled local assets (Tafsir Muyassar & Makkah Adhan)', () => {
  it('contains all 6,236 non-empty ayahs of Tafsir Muyassar aligned with chapters.json', () => {
    const raw = JSON.parse(readFileSync('public/data/tafsir-muyassar.json', 'utf8'));
    expect(Object.keys(raw)).toHaveLength(114);
    let total = 0;
    for (const chapter of chapters) {
      const list = raw[String(chapter.id)];
      expect(Array.isArray(list)).toBe(true);
      expect(list).toHaveLength(chapter.total_verses);
      for (const entry of list) {
        expect(typeof entry).toBe('string');
        expect(entry.trim().length).toBeGreaterThan(0);
      }
      total += list.length;
    }
    expect(total).toBe(6236);
    expect(raw['1'][0]).toContain('الفاتحة');
    expect(raw['2'][254]).toContain('آية الكرسي');
    expect(raw['114'][5].length).toBeGreaterThan(10);
  });

  it('includes bundled Adhan audio across web, Android res/raw, and iOS UNNotificationSound', () => {
    for (const file of [
      'public/audio/adhan-makkah.mp3',
      'android/app/src/main/res/raw/adhan_makkah.mp3',
      'ios/App/App/adhan_makkah.mp3',
      'public/licenses/TAFSIR-MUYASSAR-MIT.txt',
      'public/licenses/ADHAN-AUDIO-MIT.txt',
    ]) {
      expect(existsSync(file), `${file} should exist`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(100);
    }
    expect(statSync('ios/App/App/adhan_makkah.mp3').size).toBeLessThan(statSync('public/audio/adhan-makkah.mp3').size);
  });

  it('formats offline audio keys and sizes cleanly', () => {
    expect(audioOfflineKey('r1', 1)).toBe('surah:r1:1');
    expect(audioOfflineKey('r1', 2, 255)).toBe('ayah:r1:2:255');
    expect(formatBytesArabic(2048)).toBe('2.0 ك.ب');
    expect(formatBytesArabic(3 * 1024 * 1024)).toBe('3.0 م.ب');
  });
});
